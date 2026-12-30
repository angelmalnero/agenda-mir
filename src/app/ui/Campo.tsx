import { useId, type InputHTMLAttributes, type ReactNode } from 'react'

export function Campo({ rotulo, ayuda, ...p }: { rotulo: string; ayuda?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="rotulo">{rotulo}</label>
      <input id={id} className="campo" aria-describedby={ayuda ? `${id}a` : undefined} {...p} />
      {ayuda && <p id={`${id}a`} className="m-0 mt-1.5 text-sm text-texto-2">{ayuda}</p>}
    </div>
  )
}
export const Problema = ({ children }: { children: ReactNode }) => <p role="alert" className="aviso m-0">{children}</p>
