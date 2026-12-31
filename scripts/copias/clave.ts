// Crea tu pareja de claves para las copias, en este equipo. Uso: npm run copias:clave
// Clásicas (X25519), que entiende el age de cualquier sistema.
import { existsSync, writeFileSync } from 'node:fs'
import { generateX25519Identity, identityToRecipient } from 'age-encryption'

// Solo la pública: con ella se cierran las copias, pero no se abren. Git ignora este archivo.
const ARCHIVO = '.env.copias.local'
if (existsSync(ARCHIVO)) {
  console.error(`Ya hay una clave pública en ${ARCHIVO}. Si creas otra, las copias nuevas necesitarán la privada nueva.\nPara seguir, borra antes ese archivo.`)
  process.exit(1)
}

const privada = await generateX25519Identity(), publica = await identityToRecipient(privada)
writeFileSync(ARCHIVO, `CLAVE_PUBLICA_AGE=${publica}\n`)
console.log(`Clave PÚBLICA, la que se usa al preparar las copias. Queda guardada en ${ARCHIVO}:\n${publica}

Clave PRIVADA. Guárdala ahora en tu gestor de contraseñas y no la compartas con nadie.
Sin ella no se puede abrir ninguna copia, y no queda guardada en ningún otro sitio:
${privada}

Cuando la tengas, cierra esta terminal.`)
