<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\OrderItems;
use App\Models\Payment;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;
use Midtrans\Config;
use Midtrans\Snap;
use App\Services\DokuService;

class CheckoutController extends Controller
{
  public function __construct()
  {
    // Set Midtrans configuration
    Config::$serverKey = config('services.midtrans.server_key');
    Config::$isProduction = config('services.midtrans.is_production');
    Config::$isSanitized = config('services.midtrans.is_sanitized');
    Config::$is3ds = config('services.midtrans.is_3ds');
  }

  public function index()
  {
    return Inertia::render('customer/checkout/index');
  }

  public function processCheckout(Request $request)
  {
    $request->validate([
      'customer_name' => 'required|string|max:255',
      'table_number' => 'required|integer|min:1',
      'payment_method' => 'nullable|string|in:midtrans,doku,cash',
      'cart' => 'required|array|min:1',
      'cart.*.product.id' => 'required|exists:products,id',
      'cart.*.quantity' => 'required|integer|min:1',
      'cart.*.notes' => 'nullable|string|max:255',
    ]);

    try {
      DB::beginTransaction();

      // Create order
      $order = Order::create([
        'customer_name' => $request->customer_name,
        'table_number' => $request->table_number,
        'status' => 'pending',
      ]);

      $subtotalAmount = 0;

      // Create order items and calculate subtotal
      foreach ($request->cart as $cartItem) {
        $product = Product::findOrFail($cartItem['product']['id']);

        OrderItems::create([
          'order_id' => $order->id,
          'product_id' => $product->id,
          'quantity' => $cartItem['quantity'],
          'notes' => $cartItem['notes'] ?? null,
        ]);

        $subtotalAmount += $product->price * $cartItem['quantity'];
      }

      // Calculate tax (10%) and total amount
      $taxAmount = $subtotalAmount * 0.1;
      $totalAmount = $subtotalAmount + $taxAmount;

      $paymentMethod = $request->input('payment_method', 'cash');

      // Create payment record
      $paymentData = [
        'order_id' => $order->id,
        'amount' => $totalAmount,
        'status' => $paymentMethod === 'cash' ? 'completed' : 'pending',
        'payment_method' => $paymentMethod,
      ];

      // For cash payment, set transaction_id and paid_at immediately
      if ($paymentMethod === 'cash') {
        $paymentData['transaction_id'] = 'CASH-' . time() . '-' . $order->id;
        $paymentData['paid_at'] = now();
      }

      $payment = Payment::create($paymentData);

      $responseData = [
        'order_id' => $order->id,
        'payment_id' => $payment->id,
        'payment_method' => $paymentMethod,
      ];

      // Handle Cash payment - directly complete
      if ($paymentMethod === 'cash') {
        // Order status remains pending (waiting for kitchen)
        // Payment is already completed
        DB::commit();
        return response()->json($responseData);
      }

      if ($paymentMethod === 'midtrans') {
          // Generate unique order ID for Midtrans (format: KASIR-{timestamp}-{payment_id})
          $midtransOrderId = 'KASIR-' . time() . '-' . $payment->id;

          // Prepare Midtrans transaction
          $params = [
            'transaction_details' => [
              'order_id' => $midtransOrderId,
              'gross_amount' => (int) $totalAmount,
            ],
            'customer_details' => [
              'first_name' => $request->customer_name,
              'email' => 'customer@kasirku.com',
              'phone' => '08123456789',
            ],
            'item_details' => array_merge(
              collect($request->cart)->map(function ($cartItem) {
                $product = Product::find($cartItem['product']['id']);
                return [
                  'id' => $product->id,
                  'price' => (int) $product->price,
                  'quantity' => $cartItem['quantity'],
                  'name' => $product->name,
                ];
              })->toArray(),
              [
                [
                  'id' => 'TAX',
                  'price' => (int) $taxAmount,
                  'quantity' => 1,
                  'name' => 'Pajak (10%)',
                ]
              ]
            ),
            'callbacks' => [
              'finish' => route('checkout.finish'),
              'unfinish' => route('checkout.unfinish'),
              'error' => route('checkout.error'),
            ],
          ];

          $snapToken = Snap::getSnapToken($params);

          // Update payment with transaction ID from Midtrans
          $payment->update([
            'transaction_id' => $midtransOrderId,
          ]);

          $responseData['snap_token'] = $snapToken;

      } elseif ($paymentMethod === 'doku') {
          $invoiceNumber = 'INV-' . time() . '-' . $payment->id;
          $payment->update([
              'transaction_id' => $invoiceNumber,
          ]);

          $dokuService = new DokuService();

          $dokuOrder = [
              'amount' => $totalAmount,
              'invoice_number' => $invoiceNumber,
              'order_id' => $order->id,
          ];

          $customer = [
              'name' => $request->customer_name,
              'email' => 'customer@kasirku.com',
              'phone' => '08123456789',
          ];

          $response = $dokuService->createOrder($dokuOrder, $customer, []);

          if (isset($response['response']['payment']['url'])) {
              $responseData['redirect_url'] = $response['response']['payment']['url'];
          } else {
             Log::error('Doku Response Error', ['response' => $response]);
             throw new \Exception('Gagal mendapatkan URL pembayaran dari Doku');
          }
      }

      // Log the calculation breakdown
      Log::info('Order Total Calculation:', [
        'subtotal' => $subtotalAmount,
        'tax_amount' => $taxAmount,
        'total_amount' => $totalAmount,
        'tax_percentage' => '10%',
        'provider' => $paymentMethod
      ]);

      DB::commit();

      return response()->json($responseData);
    } catch (\Exception $e) {
      DB::rollBack();
      return response()->json([
        'error' => 'Terjadi kesalahan saat memproses pesanan: ' . $e->getMessage()
      ], 500);
    }
  }

  public function paymentFinish(Request $request)
  {
    $orderId = $request->query('order_id');
    $status = $request->query('transaction_status');

    return Inertia::render('customer/payment/finish', [
      'order_id' => $orderId,
      'status' => $status,
    ]);
  }

  public function paymentUnfinish(Request $request)
  {
    return Inertia::render('customer/payment/unfinish');
  }

  public function paymentError(Request $request)
  {
    return Inertia::render('customer/payment/error');
  }

  public function paymentNotification(Request $request)
  {
    try {
      $notification = new \Midtrans\Notification();

      $transactionStatus = $notification->transaction_status;
      $paymentType = $notification->payment_type;
      $orderId = $notification->order_id;
      $fraudStatus = $notification->fraud_status;

      $payment = Payment::where('transaction_id', $orderId)->firstOrFail();
      $order = $payment->order;

      if ($transactionStatus == 'capture') {
        if ($paymentType == 'credit_card') {
          if ($fraudStatus == 'challenge') {
            $payment->update(['status' => 'pending']);
          } else {
            $payment->update([
              'status' => 'completed',
              'paid_at' => now(),
            ]);
            $order->update(['status' => 'pending']);
          }
        }
      } elseif ($transactionStatus == 'settlement') {
        $payment->update([
          'status' => 'completed',
          'paid_at' => now(),
        ]);
        $order->update(['status' => 'pending']);
      } elseif ($transactionStatus == 'pending') {
        $payment->update(['status' => 'pending']);
      } elseif ($transactionStatus == 'deny') {
        $payment->update(['status' => 'failed']);
        $order->update(['status' => 'cancelled']);
      } elseif ($transactionStatus == 'expire') {
        $payment->update(['status' => 'failed']);
        $order->update(['status' => 'cancelled']);
      } elseif ($transactionStatus == 'cancel') {
        $payment->update(['status' => 'failed']);
        $order->update(['status' => 'cancelled']);
      }

      return response()->json(['status' => 'success']);
    } catch (\Exception $e) {
      return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
    }
  }

  public function dokuNotification(Request $request)
  {
      try {
          $invoiceNumber = $request->input('order.invoice_number');
          $transactionStatus = $request->input('transaction.status');

          if (!$invoiceNumber) {
              return response()->json(['status' => 'error', 'message' => 'Invoice number not found'], 400);
          }

          $payment = Payment::where('transaction_id', $invoiceNumber)->firstOrFail();
          $order = $payment->order;

          if ($transactionStatus == 'SUCCESS') {
               $payment->update([
                  'status' => 'completed',
                  'paid_at' => now(),
               ]);
               $order->update(['status' => 'pending']);
          } elseif ($transactionStatus == 'FAILED') {
               $payment->update(['status' => 'failed']);
               $order->update(['status' => 'cancelled']);
          }

          return response()->json(['status' => 'success']);
      } catch (\Exception $e) {
          Log::error('Doku Notification Error: ' . $e->getMessage());
          return response()->json(['status' => 'error', 'message' => $e->getMessage()], 500);
      }
  }

  public function orderStatus($orderId)
  {
    $order = Order::with(['orderItems.product.photos', 'payment'])
      ->findOrFail($orderId);

    return Inertia::render('customer/order/status', [
      'order' => $order,
    ]);
  }

  public function checkOrderStatus($orderId)
  {
    $order = Order::with(['orderItems.product.photos', 'payment'])
      ->findOrFail($orderId);

    return response()->json([
      'order' => $order,
    ]);
  }
}
