// Re-export cn utility for convenience
export { cn } from '../utils/cn';

// === @matproof/ui components (accept className, Radix-based) ===
export * from './accordion';
export * from './alert';
export * from './alert-dialog';
export * from './animated-size-container';
export * from './avatar';
export * from './badge';
export * from './breadcrumb';
export * from './button';
export * from './calendar';
export * from './card';
export * from './card-liquid-glass';
export * from './carousel';
export * from './chart';
export * from './checkbox';
export * from './collapsible';
export * from './combobox';
export * from './combobox-dropdown';
export * from './command';
export * from './context-menu';
export * from './currency-input';
export * from './date-picker';
export * from './date-range-picker';
export * from './dialog';
export * from './drawer';
export * from './dropdown-menu';
export * from './empty-card';
export * from './form';
export * from './hover-card';
export * from './icons';
export * from './inner-menu';
export * from './input';
export * from './input-group';
export * from './input-otp';
export * from './label';
export * from './multiple-selector';
export * from './navigation-menu';
export * from './popover';
export * from './progress';
export * from './quantity-input';
export * from './radio-group';
export * from './resizable';
export * from './scroll-area';
export * from './secondary-menu';
export * from './select';
export * from './select-pills';
export * from './separator';
export * from './sheet';
export * from './skeleton';
export * from './slider';
export * from './spinner';
export * from './submit-button';
export * from './switch';
export * from './table';
export * from './tabs';
export * from './textarea';
export * from './time-range-input';
export * from './toast';
export * from './toaster';
export * from './toggle';
export * from './tooltip';
export * from './use-toast';

// Chart tooltip
export {
  ClientTooltip as ChartTooltip,
  TooltipContent as ChartTooltipContent,
  TooltipTrigger as ChartTooltipTrigger,
} from './chart-tooltip';

// Editor components
export * from './editor';

// AI Elements
export * from './ai-elements/prompt-input';

// === Design-system ONLY components (not in @matproof/ui) ===
// These are re-exported so the app can import everything from '@matproof/ui'.
export {
  // Layout
  PageLayout,
  pageLayoutVariants,
  PageHeader,
  PageHeaderActions,
  PageHeaderDescription,
  // App Shell
  AppShell,
  AppShellAIChatTrigger,
  AppShellBody,
  AppShellContent,
  AppShellMain,
  AppShellNav,
  AppShellNavbar,
  AppShellNavFooter,
  AppShellNavGroup,
  AppShellNavItem,
  AppShellNavItemCollapsible,
  AppShellNavSubItem,
  AppShellRail,
  AppShellRailItem,
  AppShellSearch,
  AppShellSidebar,
  AppShellSidebarHeader,
  AppShellUserMenu,
  appShellContentVariants,
  appShellNavbarVariants,
  appShellSearchVariants,
  appShellSidebarVariants,
  useAppShell,
  // Atoms (unique to design-system)
  Container,
  Heading,
  Kbd,
  Logo,
  Stack,
  HStack,
  Text,
  // Molecules (unique to design-system)
  AIChatBody,
  CommandSearch,
  DataTableHeader,
  DataTableFilters,
  DataTableSearch,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  Grid,
  Item,
  Pagination,
  // PopoverDescription / PopoverHeader / PopoverTitle intentionally not re-exported.
  // They live in @matproof/design-system which is base-ui-backed, but
  // @matproof/ui's Popover/PopoverContent/PopoverTrigger are radix-ui.
  // Importing the base-ui sub-parts inside a radix Popover throws
  // base-ui error #47 (PopoverRootContext is missing). See the prod
  // hotfix on 2026-05-02 (PR #56) — consumers should use plain styled
  // <div>/<p> elements instead, or migrate the wrapping Popover to base-ui.
  Section,
  // Organisms (unique to design-system)
  ApprovalBanner,
  OrganizationSelector,
  ThemeSwitcher,
} from '@matproof/design-system';

export type { CommandSearchGroup } from '@matproof/design-system';
