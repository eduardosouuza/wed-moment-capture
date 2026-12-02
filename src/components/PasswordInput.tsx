import { useState, type ComponentProps } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from '@/components/ui/input';

export function PasswordInput(props: ComponentProps<typeof Input>) {
  const [visible, setVisible] = useState(false);
  return <div className="relative"><Input {...props} type={visible ? 'text' : 'password'} className={`${props.className || ''} pr-12`} /><button type="button" disabled={props.disabled} aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'} aria-pressed={visible} className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:text-[#c34860] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#e85a70]" onClick={() => setVisible(v => !v)}>{visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>;
}
