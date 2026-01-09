import { type NavItem } from '@/types';
import { ChartBarStacked, LayoutGrid, ShoppingCart, TableIcon, Utensils } from 'lucide-react';

export const mainNavItems: NavItem[] = [
    {
        title: 'Dashboard',
        href: '/admin/dashboard',
        icon: LayoutGrid,
    },
    {
        title: 'Orders',
        href: '/admin/orders',
        icon: ShoppingCart,
    },
    {
        title: 'Foods & Drinks',
        href: '/admin/products',
        icon: Utensils,
    },
    {
        title: 'Categories',
        href: '/admin/categories',
        icon: ChartBarStacked,
    },
    {
        title: 'Tables',
        href: '/admin/tables',
        icon: TableIcon,
    },
];
