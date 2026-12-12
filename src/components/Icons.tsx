/**
 * Iconos propios: rejilla de 24 px, trazo 1.75 y currentColor.
 * Son decorativos por defecto; pasa `title` si el icono comunica algo por sí solo.
 */

import type { ReactNode, SVGProps } from "react";

export type IconProps = SVGProps<SVGSVGElement> & { size?: number; title?: string };

function createIcon(paths: ReactNode) {
  return function Icon({ size = 24, title, ...props }: IconProps) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden={title ? undefined : true}
        role={title ? "img" : undefined}
        focusable="false"
        {...props}
      >
        {title ? <title>{title}</title> : null}
        {paths}
      </svg>
    );
  };
}

// Navegación
export const HomeIcon = createIcon(
  <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4v-5.5H9V20H5a1 1 0 0 1-1-1z" />,
);
export const CategoriesIcon = createIcon(
  <>
    <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
  </>,
);
export const CartIcon = createIcon(
  <>
    <path d="M3 4h2l2.2 10.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L19.5 8H6" />
    <circle cx="9.5" cy="19.5" r="1.25" />
    <circle cx="16.5" cy="19.5" r="1.25" />
  </>,
);
export const UserIcon = createIcon(
  <>
    <circle cx="12" cy="8.5" r="3.75" />
    <path d="M4.5 20c.9-3.5 3.9-5.25 7.5-5.25s6.600 1.750 7.500 5.250" />
  </>,
);

// Acciones
export const SearchIcon = createIcon(
  <>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4 4" />
  </>,
);
export const PlusIcon = createIcon(<path d="M12 5v14M5 12h14" />);
export const MinusIcon = createIcon(<path d="M5 12h14" />);
export const CloseIcon = createIcon(<path d="M6 6l12 12M18 6 6 18" />);
export const CheckIcon = createIcon(<path d="m5 12.500 4.500 4.500L19 7.500" />);
export const TrashIcon = createIcon(
  <path d="M5 7h14M10 7V5h4v2M7 7l.8 12a1 1 0 0 0 1 1h6.4a1 1 0 0 0 1-1L17 7M10 11v5M14 11v5" />,
);
export const EditIcon = createIcon(<path d="M5 19l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L9 18zM14.5 6.5l3 3" />);
export const ChevronDownIcon = createIcon(<path d="m6 9 6 6 6-6" />);
export const ChevronRightIcon = createIcon(<path d="m9 6 6 6-6 6" />);
export const ChevronLeftIcon = createIcon(<path d="m15 6-6 6 6 6" />);
export const ListViewIcon = createIcon(
  <>
    <rect x="4" y="5" width="6" height="6" rx="1.25" />
    <rect x="4" y="13" width="6" height="6" rx="1.25" />
    <path d="M13 6.5h7M13 9.5h5M13 14.5h7M13 17.5h5" />
  </>,
);
export const GridViewIcon = createIcon(
  <>
    <rect x="4" y="4" width="7" height="16" rx="1.5" />
    <rect x="13" y="4" width="7" height="16" rx="1.5" />
  </>,
);
export const FilterIcon = createIcon(<path d="M4 7h16M7 12h10M10 17h4" />);
export const HeartIcon = createIcon(
  <path d="M12 19.5s-7.500-4.500-7.500-10A4.250 4.250 0 0 1 12 6.750 4.250 4.250 0 0 1 19.500 9.500c0 5.500-7.500 10-7.500 10z" />,
);
export const UploadIcon = createIcon(<path d="M12 15V4m0 0L7.500 8.500M12 4l4.500 4.500M5 15v4a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4" />);
export const DownloadIcon = createIcon(<path d="M12 4v11m0 0 4.500-4.500M12 15l-4.500-4.500M5 15v4a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4" />);
export const PrinterIcon = createIcon(
  <path d="M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M7 14h10v6H7z" />,
);
export const ChatIcon = createIcon(
  <path d="M12 4a8 8 0 0 0-6.900 12L4 20l4.100-1.100A8 8 0 1 0 12 4zM9 12h.01M12 12h.01M15 12h.01" />,
);
export const LogoutIcon = createIcon(<path d="M14 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h8M10 12h10m0 0-3.500-3.500M20 12l-3.500 3.500" />);

// Estado y dominio
export const BoxIcon = createIcon(
  <path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8" />,
);
export const ImageIcon = createIcon(
  <>
    <rect x="4" y="4" width="16" height="16" rx="3" />
    <circle cx="9" cy="9.500" r="1.500" />
    <path d="m5 18 5-5 3 3 2.500-2.500L20 18" />
  </>,
);
export const TruckIcon = createIcon(
  <>
    <path d="M3 6h11v10H3zM14 10h4l3 3v3h-7" />
    <circle cx="7" cy="17.500" r="1.750" />
    <circle cx="17" cy="17.500" r="1.750" />
  </>,
);
export const AlertIcon = createIcon(<path d="M12 4 3 19.500h18zM12 10v4M12 17h.01" />);
export const ChartIcon = createIcon(<path d="M4 20h16M7 17v-5M12 17V5M17 17V9" />);
export const UsersIcon = createIcon(
  <>
    <circle cx="9" cy="9" r="3.250" />
    <path d="M3 19.500c.7-3 3.100-4.500 6-4.500s5.300 1.500 6 4.500M15.500 6a3.250 3.250 0 0 1 0 6.200M17.500 15.400c1.800.6 3 2 3.500 4.100" />
  </>,
);
export const ReceiptIcon = createIcon(<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" />);
export const TagIcon = createIcon(<path d="M4 4h7l9 9-7 7-9-9zM8.500 8.500h.01" />);
export const SettingsIcon = createIcon(
  <>
    <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
    <circle cx="16" cy="7" r="2.500" />
    <circle cx="8" cy="17" r="2.500" />
  </>,
);
export const ScanIcon = createIcon(
  <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9v6M12 9v6M16 9v6" />,
);

export const LockIcon = createIcon(
  <path d="M6 11h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1zM8 11V7a4 4 0 0 1 8 0v4M12 15v2" />,
);

export const MenuIcon = createIcon(<path d="M4 7h16M4 12h16M4 17h16" />);
export const LayersIcon = createIcon(<path d="M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5" />);
export const ShieldIcon = createIcon(<path d="M12 3l8 3v6c0 4.5-3.4 7.8-8 9-4.6-1.2-8-4.5-8-9V6l8-3zM9 12l2 2 4-4" />);
export const DropIcon = createIcon(<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" />);
export const BagIcon = createIcon(<path d="M5 8h14l-1 12H6L5 8zM9 8V6a3 3 0 0 1 6 0v2" />);
export const SparkIcon = createIcon(<path d="M12 3l2 6 6 2-6 2-2 8-2-8-6-2 6-2 2-6z" />);
export const LeafIcon = createIcon(<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 14M5 19c3-5 6-7 10-9" />);
