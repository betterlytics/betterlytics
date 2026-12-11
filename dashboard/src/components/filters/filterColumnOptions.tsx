import { FILTER_COLUMNS } from '@/entities/analytics/filter.entities';
import {
  ArrowRightToLineIcon,
  BatteryIcon,
  BinaryIcon,
  Building2Icon,
  CableIcon,
  CompassIcon,
  EarthIcon,
  ExternalLinkIcon,
  FileTextIcon,
  GlobeIcon,
  HashIcon,
  Link2,
  MapPinIcon,
  MonitorSmartphoneIcon,
  ShellIcon,
  SquareMousePointerIcon,
  StepBackIcon,
  SunsetIcon,
  TabletSmartphoneIcon,
  TextCursorInputIcon,
  TextSearchIcon,
} from 'lucide-react';
import { type ReactNode } from 'react';

type StandardFilterColumn = (typeof FILTER_COLUMNS)[number];
type FilterColumnSelectOptions = { value: StandardFilterColumn; icon: ReactNode }[];

export const FILTER_COLUMN_SELECT_OPTIONS: FilterColumnSelectOptions = [
  { value: 'url', icon: <TextCursorInputIcon /> },
  { value: 'domain', icon: <GlobeIcon /> },
  { value: 'device_type', icon: <TabletSmartphoneIcon /> },
  { value: 'country_code', icon: <EarthIcon /> },
  { value: 'subdivision_code', icon: <MapPinIcon /> },
  { value: 'city', icon: <Building2Icon /> },
  { value: 'browser', icon: <CompassIcon /> },
  { value: 'browser_version', icon: <HashIcon /> },
  { value: 'os', icon: <MonitorSmartphoneIcon /> },
  { value: 'os_version', icon: <BinaryIcon /> },
  { value: 'custom_event_name', icon: <SunsetIcon /> },
  { value: 'outbound_link_url', icon: <ExternalLinkIcon /> },
  { value: 'referrer_source', icon: <StepBackIcon /> },
  { value: 'referrer_source_name', icon: <BatteryIcon /> },
  { value: 'referrer_search_term', icon: <ShellIcon /> },
  { value: 'referrer_url', icon: <Link2 /> },
  { value: 'utm_source', icon: <ArrowRightToLineIcon /> },
  { value: 'utm_medium', icon: <CableIcon /> },
  { value: 'utm_campaign', icon: <FileTextIcon /> },
  { value: 'utm_term', icon: <TextSearchIcon /> },
  { value: 'utm_content', icon: <SquareMousePointerIcon /> },
] as const satisfies FilterColumnSelectOptions;
