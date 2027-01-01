// Aplica el último tema antes de pintar nada, para que no haya un destello claro por la noche.
try {
  var a = JSON.parse(localStorage.getItem('aspecto') || '{}')
  if (a.tema) document.documentElement.dataset.tema = a.tema
  if (a.texto) document.documentElement.dataset.texto = a.texto
  if (a.densidad) document.documentElement.dataset.densidad = a.densidad
} catch { /* sin almacenamiento, se queda el tema inicial */ }
