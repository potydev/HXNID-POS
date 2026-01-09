import { mainNavItems } from '@/config/app-navigation';
import { Link, usePage } from '@inertiajs/react';

export function AppBottomNav() {
    const { url } = usePage();

    return (
        <div className="fixed bottom-0 left-0 z-50 w-full border-t bg-background p-2 md:hidden">
            <div className="flex items-center justify-around">
                {mainNavItems.map((item) => (
                    <Link
                        key={item.href}
                        href={item.href}
                        className={`flex flex-col items-center justify-center space-y-1 text-xs font-medium ${
                            url.startsWith(item.href)
                                ? 'text-primary'
                                : 'text-muted-foreground hover:text-primary'
                        }`}
                    >
                        {item.icon && <item.icon className="h-5 w-5" />}
                        <span className="max-w-[80px] truncate text-center">{item.title}</span>
                    </Link>
                ))}
            </div>
        </div>
    );
}
