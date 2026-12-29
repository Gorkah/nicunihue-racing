# Salas entre amigos

En el garaje, selecciona coche, tramo, sentido, luz y asfalto. Elige **Con amigos**, pulsa **Crear sala** y escribe tu nombre. Envía el enlace solo a tu grupo. Cada invitado abre el enlace, escribe su nombre y pulsa **Entrar**. El anfitrión pulsa **Dar la salida** cuando estén todos. El límite es de diez pilotos contando al anfitrión. La sala queda cerrada a nuevas entradas durante la partida.

El anfitrión debe mantener la pestaña en primer plano hasta que terminen todos. Al cerrar la sala se pierden los resultados. Para cambiar de tramo o repetir, crea una sala nueva. En exploración libre podéis circular juntos sin meta.

El punto amarillo del mapa marca tu coche y los azules, a tus amigos. Los marcadores cercanos se separan ligeramente para que se vean.

Para correr solo contra tres rivales, elige **Carrera** en el garaje: no hace falta sala ni conexión.

## Funcionamiento

- La web es estática. Servir desde localhost o HTTPS con los archivos de lib, incluida la licencia MIT de PeerJS 1.5.5. El botón abre el mismo juego con online=1 y un fragmento con los ajustes de la sala.
- PeerJS Cloud gestiona la señalización y el navegador usa STUN de Google. Solo se carga PeerJS al enviar el formulario. La partida usa canales WebRTC directos entre cada invitado y el anfitrión. No hay servidor TURN. Si la red impide una conexión directa, probad con otra red.
- Cada navegador simula su coche. El anfitrión distribuye posiciones, orientación, progreso y tiempos de llegada. Cada cliente estima el desfase del reloj con mensajes de ida y vuelta. Los tiempos dependen de la latencia hasta el anfitrión. No hay validación competitiva de la conducción.
- Los contactos usan cajas orientadas en cada navegador. La latencia puede provocar diferencias entre pilotos. No se sincronizan daños ni obstáculos. No hay tráfico.
- **Poderes** y **SPM** (solo UAB) son ajustes de la sala y viajan al final del enlace; los enlaces antiguos, sin ellos, abren una carrera limpia. Cada navegador anuncia cuándo tiene puesto su poder y decide solo lo que le pasa a su coche: si pisa un muelle, si coge un billete o si un escudo lo aparta.
- Las patrullas las mueve el navegador del anfitrión, que manda su posición, a quién persiguen, su daño y quién las ha derribado. Los invitados solo las copian y descartan los datos que no cuadran. Siguen en marcha si el anfitrión pausa o llega a meta, pero se paran si oculta la pestaña
- Sin cuentas ni escritura en Supabase. Los enlaces del reto diario son independientes. El enlace de sala da acceso a cualquiera que lo tenga. Los pares pueden conocer sus direcciones IP.

## Prueba local

Desde la raíz, ejecuta `python3 -m http.server 8224 --bind 127.0.0.1` y abre http://localhost:8224/ en dos ventanas independientes. Necesitas internet para la señalización. Prueba crear, unirte, salir al tramo, adelantar, terminar y cerrar. Para probar en dispositivos distintos usa la web por HTTPS. Ejecuta `node --test tools/test-online.mjs` para comprobar enlaces y paquetes de posición.
