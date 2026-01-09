import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Head, router } from '@inertiajs/react';
import { CalendarIcon, DownloadIcon, EditIcon, PlusIcon, QrCodeIcon, SearchIcon, TableIcon, TrashIcon } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useState } from 'react';

// Types
interface Table {
    id: number;
    number: number;
    name: string | null;
    is_active: boolean;
    created_at: string;
    updated_at: string;
    orders_count: number;
}

interface TableFormData {
    number: number | '';
    name: string;
    is_active: boolean;
}

interface Props {
    tables: Table[];
}

const breadcrumbs: BreadcrumbItem[] = [
    {
        title: 'Dashboard',
        href: '/admin/dashboard',
    },
    {
        title: 'Tables',
        href: '/admin/tables',
    },
];

export default function TablesIndex({ tables: initialTables }: Props) {
    // State
    const [tables, setTables] = useState<Table[]>(initialTables);
    const [searchTerm, setSearchTerm] = useState('');
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [isQrModalOpen, setIsQrModalOpen] = useState(false);
    const [selectedTable, setSelectedTable] = useState<Table | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const [formData, setFormData] = useState<TableFormData>({
        number: '',
        name: '',
        is_active: true,
    });

    // Update tables when props change
    useEffect(() => {
        setTables(initialTables);
    }, [initialTables]);

    // Filter tables based on search term
    const filteredTables = tables.filter((table) => {
        const searchLower = searchTerm.toLowerCase();
        return (
            table.number.toString().includes(searchLower) ||
            (table.name && table.name.toLowerCase().includes(searchLower))
        );
    });

    // Reset form
    const resetForm = () => {
        setFormData({
            number: '',
            name: '',
            is_active: true,
        });
        setErrors({});
    };

    // Open create modal
    const openCreateModal = () => {
        resetForm();
        setIsCreateModalOpen(true);
    };

    // Open edit modal
    const openEditModal = (table: Table) => {
        setFormData({
            number: table.number,
            name: table.name || '',
            is_active: table.is_active,
        });
        setSelectedTable(table);
        setErrors({});
        setIsEditModalOpen(true);
    };

    // Open delete modal
    const openDeleteModal = (table: Table) => {
        setSelectedTable(table);
        setIsDeleteModalOpen(true);
    };

    // Open QR code modal
    const openQrModal = (table: Table) => {
        setSelectedTable(table);
        setIsQrModalOpen(true);
    };

    // Handle input change
    const handleInputChange = (field: keyof TableFormData, value: string | number | boolean) => {
        setFormData((prev) => ({
            ...prev,
            [field]: value,
        }));
        // Clear error for this field
        if (errors[field]) {
            setErrors((prev) => {
                const newErrors = { ...prev };
                delete newErrors[field];
                return newErrors;
            });
        }
    };

    // Handle create
    const handleCreate = async () => {
        setIsLoading(true);
        setErrors({});

        try {
            router.post(
                route('tables.store'),
                formData,
                {
                    onSuccess: () => {
                        setIsCreateModalOpen(false);
                        resetForm();
                    },
                    onError: (errors) => {
                        setErrors(errors as Record<string, string>);
                    },
                    onFinish: () => {
                        setIsLoading(false);
                    },
                }
            );
        } catch (error) {
            console.error('Error creating table:', error);
            setIsLoading(false);
        }
    };

    // Handle edit
    const handleEdit = async () => {
        if (!selectedTable) return;

        setIsLoading(true);
        setErrors({});

        try {
            router.put(
                route('tables.update', selectedTable.id),
                formData,
                {
                    onSuccess: () => {
                        setIsEditModalOpen(false);
                        resetForm();
                        setSelectedTable(null);
                    },
                    onError: (errors) => {
                        setErrors(errors as Record<string, string>);
                    },
                    onFinish: () => {
                        setIsLoading(false);
                    },
                }
            );
        } catch (error) {
            console.error('Error updating table:', error);
            setIsLoading(false);
        }
    };

    // Handle delete
    const handleDelete = async () => {
        if (!selectedTable) return;

        setIsLoading(true);

        try {
            router.delete(route('tables.destroy', selectedTable.id), {
                onSuccess: () => {
                    setIsDeleteModalOpen(false);
                    setSelectedTable(null);
                },
                onFinish: () => {
                    setIsLoading(false);
                },
            });
        } catch (error) {
            console.error('Error deleting table:', error);
            setIsLoading(false);
        }
    };

    // Get QR code URL
    const getQrCodeUrl = (tableNumber: number) => {
        const baseUrl = window.location.origin;
        return `${baseUrl}/table/${tableNumber}`;
    };

    // Download QR code as PNG
    const downloadQrCode = (tableNumber: number) => {
        const canvas = document.getElementById(`qr-code-${tableNumber}`) as HTMLCanvasElement;
        if (!canvas) return;

        const url = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.download = `table-${tableNumber}-qr-code.png`;
        link.href = url;
        link.click();
    };

    // Format date
    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('id-ID', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Tables Management" />

            <div className="flex h-full flex-1 flex-col gap-6 overflow-x-auto rounded-xl p-6">
                {/* Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-semibold">Tables Management</h1>
                        <p className="text-muted-foreground">Manage restaurant tables and generate QR codes</p>
                    </div>

                    <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
                        <DialogTrigger asChild>
                            <Button onClick={openCreateModal}>
                                <PlusIcon />
                                Add Table
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-md">
                            <DialogHeader>
                                <DialogTitle>Add New Table</DialogTitle>
                                <DialogDescription>Create a new table for your restaurant</DialogDescription>
                            </DialogHeader>

                            <div className="space-y-4">
                                {/* Table Number */}
                                <div className="space-y-2">
                                    <Label htmlFor="number">Table Number *</Label>
                                    <Input
                                        id="number"
                                        type="number"
                                        min="1"
                                        value={formData.number}
                                        onChange={(e) => handleInputChange('number', parseInt(e.target.value) || '')}
                                        placeholder="Enter table number"
                                        autoFocus
                                    />
                                    {errors.number && <p className="text-sm text-red-600">{errors.number}</p>}
                                </div>

                                {/* Table Name */}
                                <div className="space-y-2">
                                    <Label htmlFor="name">Table Name (Optional)</Label>
                                    <Input
                                        id="name"
                                        value={formData.name}
                                        onChange={(e) => handleInputChange('name', e.target.value)}
                                        placeholder="e.g., VIP Table, Window Table"
                                    />
                                    {errors.name && <p className="text-sm text-red-600">{errors.name}</p>}
                                </div>

                                {/* Is Active */}
                                <div className="flex items-center justify-between space-x-2">
                                    <Label htmlFor="is_active">Active</Label>
                                    <Switch
                                        id="is_active"
                                        checked={formData.is_active}
                                        onCheckedChange={(checked) => handleInputChange('is_active', checked)}
                                    />
                                </div>
                            </div>

                            <DialogFooter>
                                <Button variant="outline" onClick={() => setIsCreateModalOpen(false)} disabled={isLoading}>
                                    Cancel
                                </Button>
                                <Button onClick={handleCreate} disabled={isLoading || !formData.number}>
                                    {isLoading ? 'Creating...' : 'Create Table'}
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                </div>

                {/* Search */}
                <div className="relative max-w-md">
                    <SearchIcon className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 transform text-muted-foreground" />
                    <Input placeholder="Search tables..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10" />
                </div>

                {/* Tables Grid */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {filteredTables.map((table) => (
                        <Card key={table.id} className="overflow-hidden transition-shadow hover:shadow-md">
                            <CardHeader className="pb-3">
                                <div className="flex items-center gap-3">
                                    <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                                        <TableIcon className="h-6 w-6 text-primary" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <CardTitle className="truncate text-lg">
                                            {table.name || `Table ${table.number}`}
                                        </CardTitle>
                                        <div className="mt-1 flex items-center gap-2">
                                            <Badge variant="secondary" className="text-xs">
                                                #{table.number}
                                            </Badge>
                                            {table.is_active ? (
                                                <Badge variant="default" className="text-xs">
                                                    Active
                                                </Badge>
                                            ) : (
                                                <Badge variant="destructive" className="text-xs">
                                                    Inactive
                                                </Badge>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </CardHeader>

                            <CardContent className="pt-0">
                                <div className="space-y-3">
                                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                        <CalendarIcon className="h-4 w-4" />
                                        <span>Created {formatDate(table.created_at)}</span>
                                    </div>

                                    {table.orders_count > 0 && (
                                        <div className="text-sm text-muted-foreground">
                                            <span className="font-medium">{table.orders_count}</span> order(s)
                                        </div>
                                    )}

                                    <div className="flex gap-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="flex-1"
                                            onClick={() => openQrModal(table)}
                                        >
                                            <QrCodeIcon className="h-4 w-4" />
                                            QR Code
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="flex-1"
                                            onClick={() => openEditModal(table)}
                                        >
                                            <EditIcon className="h-4 w-4" />
                                            Edit
                                        </Button>
                                        <Button
                                            variant="destructive"
                                            size="sm"
                                            className="flex-1"
                                            onClick={() => openDeleteModal(table)}
                                            disabled={table.orders_count > 0}
                                        >
                                            <TrashIcon className="h-4 w-4" />
                                            Delete
                                        </Button>
                                    </div>

                                    {table.orders_count > 0 && (
                                        <p className="rounded bg-amber-50 p-2 text-xs text-amber-600">
                                            ⚠️ Cannot delete table with orders
                                        </p>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                {/* Empty state */}
                {filteredTables.length === 0 && (
                    <div className="py-12 text-center">
                        <TableIcon className="mx-auto h-12 w-12 text-gray-400" />
                        <h3 className="mt-2 text-sm font-medium text-gray-900">No tables found</h3>
                        <p className="mt-1 text-sm text-gray-500">
                            {searchTerm ? 'Try adjusting your search criteria' : 'Get started by adding a new table'}
                        </p>
                        {!searchTerm && (
                            <div className="mt-6">
                                <Button onClick={openCreateModal}>
                                    <PlusIcon />
                                    Add your first table
                                </Button>
                            </div>
                        )}
                    </div>
                )}

                {/* Statistics */}
                {tables.length > 0 && (
                    <div className="border-t pt-6">
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                            <Card>
                                <CardContent className="p-4">
                                    <div className="text-2xl font-bold text-primary">{tables.length}</div>
                                    <p className="text-sm text-muted-foreground">Total Tables</p>
                                </CardContent>
                            </Card>
                            <Card>
                                <CardContent className="p-4">
                                    <div className="text-2xl font-bold text-green-600">
                                        {tables.filter((t) => t.is_active).length}
                                    </div>
                                    <p className="text-sm text-muted-foreground">Active Tables</p>
                                </CardContent>
                            </Card>
                            <Card>
                                <CardContent className="p-4">
                                    <div className="text-2xl font-bold text-blue-600">
                                        {tables.reduce((total, t) => total + t.orders_count, 0)}
                                    </div>
                                    <p className="text-sm text-muted-foreground">Total Orders</p>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                )}

                {/* Edit Modal */}
                <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
                    <DialogContent className="max-w-md">
                        <DialogHeader>
                            <DialogTitle>Edit Table</DialogTitle>
                            <DialogDescription>Update table information</DialogDescription>
                        </DialogHeader>

                        <div className="space-y-4">
                            {/* Table Number */}
                            <div className="space-y-2">
                                <Label htmlFor="edit-number">Table Number *</Label>
                                <Input
                                    id="edit-number"
                                    type="number"
                                    min="1"
                                    value={formData.number}
                                    onChange={(e) => handleInputChange('number', parseInt(e.target.value) || '')}
                                    placeholder="Enter table number"
                                    autoFocus
                                />
                                {errors.number && <p className="text-sm text-red-600">{errors.number}</p>}
                            </div>

                            {/* Table Name */}
                            <div className="space-y-2">
                                <Label htmlFor="edit-name">Table Name (Optional)</Label>
                                <Input
                                    id="edit-name"
                                    value={formData.name}
                                    onChange={(e) => handleInputChange('name', e.target.value)}
                                    placeholder="e.g., VIP Table, Window Table"
                                />
                                {errors.name && <p className="text-sm text-red-600">{errors.name}</p>}
                            </div>

                            {/* Is Active */}
                            <div className="flex items-center justify-between space-x-2">
                                <Label htmlFor="edit-is_active">Active</Label>
                                <Switch
                                    id="edit-is_active"
                                    checked={formData.is_active}
                                    onCheckedChange={(checked) => handleInputChange('is_active', checked)}
                                />
                            </div>
                        </div>

                        <DialogFooter>
                            <Button variant="outline" onClick={() => setIsEditModalOpen(false)} disabled={isLoading}>
                                Cancel
                            </Button>
                            <Button onClick={handleEdit} disabled={isLoading || !formData.number}>
                                {isLoading ? 'Updating...' : 'Update Table'}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                {/* Delete Confirmation Modal */}
                <Dialog open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Delete Table</DialogTitle>
                            <DialogDescription>
                                Are you sure you want to delete "{selectedTable?.name || `Table ${selectedTable?.number}`}"? This action cannot be undone.
                                {selectedTable?.orders_count && selectedTable.orders_count > 0 && (
                                    <span className="mt-2 block font-medium text-amber-600">
                                        Warning: This table has {selectedTable.orders_count} order(s). Please delete these orders first.
                                    </span>
                                )}
                            </DialogDescription>
                        </DialogHeader>

                        <DialogFooter>
                            <Button variant="outline" onClick={() => setIsDeleteModalOpen(false)} disabled={isLoading}>
                                Cancel
                            </Button>
                            <Button
                                variant="destructive"
                                onClick={handleDelete}
                                disabled={isLoading || (selectedTable ? selectedTable.orders_count > 0 : false)}
                            >
                                {isLoading ? 'Deleting...' : 'Delete Table'}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                {/* QR Code Modal */}
                <Dialog open={isQrModalOpen} onOpenChange={setIsQrModalOpen}>
                    <DialogContent className="max-w-md">
                        <DialogHeader>
                            <DialogTitle>QR Code - {selectedTable?.name || `Table ${selectedTable?.number}`}</DialogTitle>
                            <DialogDescription>
                                Scan this QR code to access the menu for this table
                            </DialogDescription>
                        </DialogHeader>

                        {selectedTable && (
                            <div className="space-y-4">
                                <div className="flex justify-center rounded-lg border bg-white p-4" data-qr-code={selectedTable.number}>
                                    <QRCodeSVG
                                        value={getQrCodeUrl(selectedTable.number)}
                                        size={256}
                                        level="H"
                                        includeMargin={true}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label>Table URL</Label>
                                    <div className="flex items-center gap-2">
                                        <Input
                                            value={getQrCodeUrl(selectedTable.number)}
                                            readOnly
                                            className="font-mono text-sm"
                                        />
                                        <Button
                                            variant="outline"
                                            size="icon"
                                            onClick={() => {
                                                navigator.clipboard.writeText(getQrCodeUrl(selectedTable.number));
                                            }}
                                        >
                                            <DownloadIcon className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>

                                <Button
                                    className="w-full"
                                    onClick={() => {
                                        // Find SVG element in the modal
                                        const svg = document.querySelector('[data-qr-code] svg') as SVGSVGElement;
                                        if (!svg) return;

                                        const svgData = new XMLSerializer().serializeToString(svg);
                                        const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
                                        const url = URL.createObjectURL(svgBlob);
                                        
                                        const img = new Image();
                                        img.onload = () => {
                                            const canvas = document.createElement('canvas');
                                            canvas.width = 512;
                                            canvas.height = 512;
                                            const ctx = canvas.getContext('2d');
                                            if (!ctx) return;
                                            
                                            ctx.fillStyle = 'white';
                                            ctx.fillRect(0, 0, canvas.width, canvas.height);
                                            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                                            
                                            const pngUrl = canvas.toDataURL('image/png');
                                            const link = document.createElement('a');
                                            link.download = `table-${selectedTable.number}-qr-code.png`;
                                            link.href = pngUrl;
                                            link.click();
                                            URL.revokeObjectURL(url);
                                        };
                                        img.src = url;
                                    }}
                                >
                                    <DownloadIcon className="mr-2 h-4 w-4" />
                                    Download QR Code
                                </Button>
                            </div>
                        )}
                    </DialogContent>
                </Dialog>
            </div>
        </AppLayout>
    );
}

