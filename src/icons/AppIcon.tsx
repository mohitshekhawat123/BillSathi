import React from 'react';
import ArrowDownLeft from 'lucide-react-native/icons/arrow-down-left';
import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import ArrowLeftRight from 'lucide-react-native/icons/arrow-left-right';
import ArrowRight from 'lucide-react-native/icons/arrow-right';
import ArrowUpRight from 'lucide-react-native/icons/arrow-up-right';
import Bell from 'lucide-react-native/icons/bell';
import Building2 from 'lucide-react-native/icons/building-2';
import Camera from 'lucide-react-native/icons/camera';
import Check from 'lucide-react-native/icons/check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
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
import Settings2 from 'lucide-react-native/icons/settings-2';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import Smartphone from 'lucide-react-native/icons/smartphone';
import Sparkles from 'lucide-react-native/icons/sparkles';
import Tv from 'lucide-react-native/icons/tv';
import Wallet from 'lucide-react-native/icons/wallet';
import Wifi from 'lucide-react-native/icons/wifi';
import Zap from 'lucide-react-native/icons/zap';

const icons = {
  home: House, bills: ReceiptText, khata: Wallet, notes: NotebookPen, add: Plus, back: ArrowLeft,
  next: ArrowRight, settings: Settings2, bell: Bell, check: Check, receipt: Receipt,
  electricity: Zap, water: Droplet, wifi: Wifi, gas: Flame, mobile: Smartphone, dth: Tv,
  rent: House, maintenance: Building2, maid: Sparkles, insurance: ShieldCheck,
  income: ArrowDownLeft, expense: ArrowUpRight, transfer: ArrowLeftRight,
  camera: Camera, image: Image, voice: Mic, lock: LockKeyhole,
  previous: ChevronLeft, forward: ChevronRight, expand: ChevronDown,
};
export type IconName = keyof typeof icons;
export function AppIcon({ name, color, size = 22 }: { name: IconName; color: string; size?: number }) {
  const Icon = icons[name];
  return <Icon size={size} color={color} strokeWidth={1.8} accessible={false} />;
}
