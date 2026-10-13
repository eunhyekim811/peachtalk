import React from 'react';
import {
  Star,
  MessageCircle,
  CreditCard,
  MoreHorizontal,
  MoreVertical,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Menu,
  Settings,
  User,
  Camera,
  Image,
  Bell,
  Send,
  ShieldAlert,
  Volume2,
  Check,
  X,
  Lock,
  Mail,
  Eye,
  EyeOff,
  HelpCircle,
  FileText,
  RotateCw,
  LogOut,
  Trash2,
  Heart,
  Sliders,
  Sparkles,
  QrCode,
  AlertCircle,
  VolumeX,
  Link2,
} from 'lucide-react-native';

export type IconName =
  | 'star'
  | 'chat'
  | 'credit-card'
  | 'more'
  | 'more-vertical'
  | 'back'
  | 'chevron-down'
  | 'chevron-up'
  | 'chevron-right'
  | 'menu'
  | 'settings'
  | 'user'
  | 'camera'
  | 'image'
  | 'bell'
  | 'send'
  | 'shield-alert'
  | 'volume'
  | 'volume-mute'
  | 'check'
  | 'close'
  | 'lock'
  | 'mail'
  | 'eye'
  | 'eye-off'
  | 'help'
  | 'file-text'
  | 'refresh'
  | 'log-out'
  | 'trash'
  | 'heart'
  | 'sliders'
  | 'sparkles'
  | 'qrcode'
  | 'alert'
  | 'link';

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

const ICON_MAP: Record<IconName, React.ComponentType<any>> = {
  'star': Star,
  'chat': MessageCircle,
  'credit-card': CreditCard,
  'more': MoreHorizontal,
  'more-vertical': MoreVertical,
  'back': ChevronLeft,
  'chevron-down': ChevronDown,
  'chevron-up': ChevronUp,
  'chevron-right': ChevronRight,
  'menu': Menu,
  'settings': Settings,
  'user': User,
  'camera': Camera,
  'image': Image,
  'bell': Bell,
  'send': Send,
  'shield-alert': ShieldAlert,
  'volume': Volume2,
  'volume-mute': VolumeX,
  'check': Check,
  'close': X,
  'lock': Lock,
  'mail': Mail,
  'eye': Eye,
  'eye-off': EyeOff,
  'help': HelpCircle,
  'file-text': FileText,
  'refresh': RotateCw,
  'log-out': LogOut,
  'trash': Trash2,
  'heart': Heart,
  'sliders': Sliders,
  'sparkles': Sparkles,
  'qrcode': QrCode,
  'alert': AlertCircle,
  'link': Link2,
};

export const Icon: React.FC<IconProps> = ({
  name,
  size = 20,
  color = '#1E2024',
  strokeWidth = 1.75,
}) => {
  const Component = ICON_MAP[name] || Star;
  return <Component size={size} color={color} strokeWidth={strokeWidth} />;
};

export default Icon;
