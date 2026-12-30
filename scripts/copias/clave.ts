// Crea tu pareja de claves para las copias, en este equipo. Uso: npm run copias:clave
// Clásicas (X25519), que entiende el age de cualquier sistema.
import { generateX25519Identity, identityToRecipient } from 'age-encryption'

const privada = await generateX25519Identity()
console.log(`Clave PÚBLICA, la que se usa al preparar las copias:\n${await identityToRecipient(privada)}

Clave PRIVADA. Guárdala ahora en tu gestor de contraseñas y no la compartas con nadie.
Sin ella no se puede abrir ninguna copia, y no queda guardada en ningún otro sitio:
${privada}

Cuando la tengas, cierra esta terminal.`)
