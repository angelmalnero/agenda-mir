import { createHash, createHmac, pbkdf2Sync, randomBytes } from 'node:crypto'

export const aleatoria = () => randomBytes(32).toString('base64url')
export const resumen = (clave: string) => createHash('sha256').update(clave).digest('hex')
/** Lo que guarda PostgreSQL de una contraseña. Así la contraseña no aparece en ninguna orden SQL. */
export function scram(contrasena: string, sal = randomBytes(16), vueltas = 4096): string {
  const base = pbkdf2Sync(contrasena, sal, vueltas, 32, 'sha256')
  const hmac = (texto: string) => createHmac('sha256', base).update(texto).digest()
  const guardada = createHash('sha256').update(hmac('Client Key')).digest('base64')
  return `SCRAM-SHA-256$${vueltas}:${sal.toString('base64')}$${guardada}:${hmac('Server Key').toString('base64')}`
}
/** Solo lleva resúmenes: con esto no se puede entrar. */
export const ordenes = (contrasena: string, aviso: string) => `alter role copias login password '${scram(contrasena)}';
insert into privado.clave_copia (resumen) values ('${resumen(aviso)}')
  on conflict (unica) do update set resumen = excluded.resumen;`
