<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class DokuService
{
    protected $clientId;
    protected $secretKey;
    protected $isProduction;
    protected $baseUrl;

    public function __construct()
    {
        $this->clientId = config('services.doku.client_id');
        $this->secretKey = config('services.doku.secret_key');
        $this->isProduction = config('services.doku.is_production', false);
        $this->baseUrl = $this->isProduction
            ? 'https://api.doku.com'
            : 'https://api-sandbox.doku.com';

        // Log environment for debugging
        Log::info('Doku Service Initialized', [
            'environment' => $this->isProduction ? 'PRODUCTION' : 'SANDBOX',
            'client_id' => $this->clientId,
            'url' => $this->baseUrl
        ]);
    }

    public function createOrder($order, $customer, $items)
    {
        $requestId = (string) \Illuminate\Support\Str::uuid();
        $requestTimestamp = now()->format('Y-m-d\TH:i:s\Z');
        $targetPath = '/checkout/v1/payment';

        $body = [
            'order' => [
                'amount' => (int) $order['amount'],
                'invoice_number' => $order['invoice_number'],
                'currency' => 'IDR',
                'callback_url' => route('doku.callback'), // We will implement this route
                'auto_redirect_url' => route('order.status', ['orderId' => $order['order_id']]),
            ],
            'payment' => [
                'payment_due_date' => 60, // 60 minutes
            ],
            'customer' => [
                'name' => $customer['name'],
                'email' => $customer['email'] ?? 'customer@kasirku.com',
                'phone' => $customer['phone'] ?? '08123456789',
            ]
        ];

        $jsonBody = json_encode($body);
        $digest = base64_encode(hash('sha256', $jsonBody, true));

        $signatureComponent = "Client-Id:" . $this->clientId . "\n" .
            "Request-Id:" . $requestId . "\n" .
            "Request-Timestamp:" . $requestTimestamp . "\n" .
            "Request-Target:" . $targetPath . "\n" .
            "Digest:" . $digest;

        $signature = base64_encode(hash_hmac('sha256', $signatureComponent, $this->secretKey, true));

        $response = Http::withHeaders([
            'Client-Id' => $this->clientId,
            'Request-Id' => $requestId,
            'Request-Timestamp' => $requestTimestamp,
            'Signature' => 'HMACSHA256=' . $signature,
            'Content-Type' => 'application/json',
        ])->post($this->baseUrl . $targetPath, $body);

        if ($response->successful()) {
            return $response->json();
        }

        Log::error('Doku Payment Error: ' . $response->body());
        throw new \Exception('Doku Payment Gateway Error: ' . $response->json()['error']['message'] ?? $response->body());
    }
}
