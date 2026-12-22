# Mejora ronda 6

Rama: `feat/mejora-ronda-6` (sale de `feat/mejora-ronda-5`).

## Informe de cierre
```
Estado: COMPLETED
Hecho: mascota de escritorio: al soltarla en el aire cae con gravedad, rebota una vez y se aplasta al aterrizar;
  al arrastrarla cuelga de la nuca y se balancea contra el movimiento; dormida, suben tres zetas; mientras se
  arrastra o cae va a 60 fps aunque estuviera en ahorro. En la habitación: la mascota gira la cabeza hacia el objeto
  que abres, la campanilla del collar es un péndulo que responde a saltos e inclinaciones, el potos es un péndulo
  pesado que se aparta al rozarlo, y cada objeto adelanta en pequeño su gesto al pasar el ratón (cajón, reflejo,
  antena, ondas, parpadeo del CRT). El aviso de cuenta atrás abre Enfoque › Agenda.
Archivos: Overlay.tsx (caída, balanceo, zetas, fps al arrastrar), components/Pet.tsx (mirada dirigida, campanilla),
  App.tsx (evento nko:look, pestaña pedida), components/Room.tsx (potos con péndulo), modules/Focus.tsx (pestaña
  pedida, a prueba del doble render de StrictMode), styles/app.css.
Validación: core 44/44, server 15/15, web 8/8; typecheck web y desktop; audit 0; Electron smoke; anti-slop 18/18.
  Playwright: caída medida (−330 px → 0 con rebote a −22 px y vuelta a 0), balanceo de −14,6° al arrastrar,
  ahorro a 15 fps a los ~9 s, mirada hacia el shoji al abrir historia, potos y campanilla se mueven, cabecera abre
  Agenda, flujos de rondas 3-5 sin errores, reduced-motion sin animaciones infinitas.
  Fotogramas: mediana 16,7 ms; los picos varían mucho entre ejecuciones (3 a 30 fotogramas largos) y son de raster,
  no de scripts, con el equipo cargado por otras aplicaciones. No se puede sacar una cifra fiable aquí.
Pendiente / riesgos: la mascota de escritorio no se asoma por los bordes ni mira al cursor fuera de su caja
  (la ventana es click-through y no recibe el ratón cuando no está encima).
```
