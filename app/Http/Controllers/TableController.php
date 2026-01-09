<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\Table;
use Illuminate\Http\Request;
use Inertia\Inertia;

class TableController extends Controller
{
    /**
     * Display menu for specific table
     */
    public function showMenu(Request $request, $tableNumber)
    {
        // Find or create table
        $table = Table::firstOrCreate(
            ['number' => $tableNumber],
            ['is_active' => true]
        );

        if (!$table->is_active) {
            abort(404, 'Meja tidak tersedia');
        }

        $query = Product::with(['category', 'photos']);

        // Apply search filter
        if ($request->has('search') && $request->search) {
            $searchTerm = $request->search;
            $query->where(function ($q) use ($searchTerm) {
                $q->where('name', 'like', "%{$searchTerm}%")
                    ->orWhereHas('category', function ($q2) use ($searchTerm) {
                        $q2->where('name', 'like', "%{$searchTerm}%");
                    });
            });
        }

        // Apply category filter
        if ($request->has('category') && $request->category && $request->category !== 'all') {
            $query->where('category_id', $request->category);
        }

        // Paginate results
        $perPage = 12;
        $products = $query->latest()->paginate($perPage);

        $categories = Category::all();

        // Return JSON for AJAX requests (infinite scroll)
        if (($request->wantsJson() || $request->ajax()) && $request->has('page') && $request->page > 1) {
            return response()->json([
                'products' => $products->items(),
                'pagination' => [
                    'current_page' => $products->currentPage(),
                    'last_page' => $products->lastPage(),
                    'per_page' => $products->perPage(),
                    'total' => $products->total(),
                    'has_more_pages' => $products->hasMorePages(),
                ]
            ]);
        }

        // Return Inertia page for initial load
        return Inertia::render('customer/table-menu', [
            "table" => $table,
            "products" => $products->items(),
            "categories" => $categories,
            "pagination" => [
                'current_page' => $products->currentPage(),
                'last_page' => $products->lastPage(),
                'per_page' => $products->perPage(),
                'total' => $products->total(),
                'has_more_pages' => $products->hasMorePages(),
            ]
        ]);
    }

    /**
     * Display a listing of tables (Admin)
     */
    public function index()
    {
        $tables = Table::withCount('orders')->orderBy('number')->get();
        return Inertia::render('admin/tables/index', [
            "tables" => $tables,
        ]);
    }

    /**
     * Store a newly created table (Admin)
     */
    public function store(Request $request)
    {
        $request->validate([
            'number' => 'required|integer|min:1|unique:tables,number',
            'name' => 'nullable|string|max:255',
        ]);

        Table::create([
            'number' => $request->number,
            'name' => $request->name,
            'is_active' => true,
        ]);

        return redirect()->route('tables.index')->with('success', 'Table created successfully.');
    }

    /**
     * Update the specified table (Admin)
     */
    public function update(Request $request, Table $table)
    {
        $request->validate([
            'number' => 'required|integer|min:1|unique:tables,number,' . $table->id,
            'name' => 'nullable|string|max:255',
            'is_active' => 'boolean',
        ]);

        $table->update($request->all());

        return redirect()->route('tables.index')->with('success', 'Table updated successfully.');
    }

    /**
     * Remove the specified table (Admin)
     */
    public function destroy(Table $table)
    {
        // Check if table has orders
        if ($table->orders()->count() > 0) {
            return back()->withErrors([
                'error' => 'Cannot delete table that has orders. Please delete the orders first.'
            ]);
        }

        $table->delete();

        return redirect()->route('tables.index')->with('success', 'Table deleted successfully.');
    }
}
