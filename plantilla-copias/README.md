# Copias de seguridad de la agenda

Repositorio **privado**. Cada noche exporta la base de datos y las cuentas, lo cifra con [age](https://age-encryption.org) y lo guarda como Release. Aquí solo está la clave pública: sin la privada, que no está en ningún repositorio, las copias no se pueden abrir.

- **Lanzar una ahora:** Actions, «Copia diaria», «Run workflow».
- **Cuánto duran:** las 30 últimas diarias y la primera de cada uno de los 12 últimos meses.
- **Si falla,** GitHub avisa por email y no se borra ninguna antigua.
- **Restaurar:** con `npm run copias:restaurar`, desde el repositorio de la app. Los pasos están en su README.
- **Borrar una antes de tiempo:** en Releases, ábrela, pulsa «Delete» y borra también su etiqueta.
