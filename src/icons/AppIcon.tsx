import { DesignIcon, type Artwork } from './DesignIcon';
import Key from 'lucide-react-native/icons/key-round';
import CreditCard from 'lucide-react-native/icons/credit-card';
import Landmark from 'lucide-react-native/icons/landmark';
import GraduationCap from 'lucide-react-native/icons/graduation-cap';
import Repeat from 'lucide-react-native/icons/repeat';
import Link from 'lucide-react-native/icons/link';
import React from 'react';
import ArrowLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import More from 'lucide-react-native/icons/ellipsis-vertical';
import Search from 'lucide-react-native/icons/search';
import X from 'lucide-react-native/icons/x';
import Pin from 'lucide-react-native/icons/pin';
import PinOff from 'lucide-react-native/icons/pin-off';
import Trash from 'lucide-react-native/icons/trash-2';
import Edit from 'lucide-react-native/icons/square-pen';
import Calendar from 'lucide-react-native/icons/calendar-days';
import Clock from 'lucide-react-native/icons/clock-3';
import Play from 'lucide-react-native/icons/play';
import Pause from 'lucide-react-native/icons/pause';
import Square from 'lucide-react-native/icons/square';
import Archive from 'lucide-react-native/icons/archive';
import ExternalLink from 'lucide-react-native/icons/external-link';
import RotateCcw from 'lucide-react-native/icons/rotate-ccw';
import Skip from 'lucide-react-native/icons/skip-forward';
import ArrowRight from 'lucide-react-native/icons/arrow-right';
import Bell from 'lucide-react-native/icons/bell';
import Building2 from 'lucide-react-native/icons/building-2';
import Camera from 'lucide-react-native/icons/camera';
import Check from 'lucide-react-native/icons/check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import Droplet from 'lucide-react-native/icons/droplet';
import Flame from 'lucide-react-native/icons/flame';
import House from 'lucide-react-native/icons/house';
import Image from 'lucide-react-native/icons/image';
import LockKeyhole from 'lucide-react-native/icons/lock-keyhole';
import Mic from 'lucide-react-native/icons/mic';
import NotebookPen from 'lucide-react-native/icons/notebook-pen';
import Plus from 'lucide-react-native/icons/plus';
import Receipt from 'lucide-react-native/icons/receipt-indian-rupee';
import ReceiptText from 'lucide-react-native/icons/receipt-text';
import Settings2 from 'lucide-react-native/icons/settings';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import Smartphone from 'lucide-react-native/icons/smartphone';
import Sparkles from 'lucide-react-native/icons/sparkles';
import Tv from 'lucide-react-native/icons/tv';
import Wifi from 'lucide-react-native/icons/wifi';
import Zap from 'lucide-react-native/icons/zap';

const icons = {
  home: House, bills: ReceiptText, notes: NotebookPen, add: Plus, back: ArrowLeft,
  next: ArrowRight, settings: Settings2, bell: Bell, check: Check, receipt: Receipt,
  electricity: Zap, water: Droplet, wifi: Wifi, gas: Flame, mobile: Smartphone, dth: Tv,
  card: CreditCard, bank: Landmark, school: GraduationCap, repeat: Repeat, link: Link, rent: Key, maintenance: Building2, maid: Sparkles, insurance: ShieldCheck,
  camera: Camera, image: Image, voice: Mic, lock: LockKeyhole,
  expand: ChevronDown, right: ChevronRight, more: More, search: Search, close: X,
  pin: Pin, unpin: PinOff, delete: Trash, edit: Edit, calendar: Calendar, clock: Clock,
  play: Play, pause: Pause, stop: Square, archive: Archive, external: ExternalLink, undo: RotateCcw, skip: Skip,
};
export type IconName = keyof typeof icons;
const light: Partial<Record<IconName, Artwork>> = {
  search: '64SearchIcon', settings: '64SettingsIcon', back: '94BackIcon', more: '94MoreIcon', edit: '94PencilIcon',
  electricity: '64ZapIcon', mobile: '64SmartphoneIcon', wifi: '64WifiIcon1', card: '64CardIcon', dth: '79TvIcon',
  maintenance: '79BuildingIcon', insurance: '79ShieldIcon', rent: '79KeyIcon', bell: '94BellIcon',
  link: '94LinkIcon', repeat: '94RepeatIcon', calendar: '94CalendarIcon1', clock: '125ClockIcon', lock: '125LockIcon',
  right: '94ChevronIcon', camera: '593CameraIcon', close: '593XIcon', image: '110ImageIcon', voice: '110MicIcon',
};
export function AppIcon({ name, color, size = 22 }: { name: IconName; color: string; size?: number }) {
  const asset = light[name];
  if (asset && color === '#16211c') return <DesignIcon asset={asset} />;
  if (name === 'add' && color === '#ffffff') return <DesignIcon asset="64PlusIcon" />;
  if (color === '#ecf1ee' && (name === 'search' || name === 'settings' || name === 'electricity' || name === 'mobile' || name === 'wifi' || name === 'card')) {
    return <DesignIcon asset={({ search: '1334SearchIcon', settings: '1334SettingsIcon', electricity: '1334ZapIcon', mobile: '1334SmartphoneIcon', wifi: '1334WifiIcon1', card: '1334CardIcon' } as const)[name]} />;
  }
  const Icon = icons[name];
  return <Icon size={size} color={color} strokeWidth={1.8} accessible={false} />;
}
