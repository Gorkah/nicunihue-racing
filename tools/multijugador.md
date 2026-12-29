# Salas entre amigos

En el garaje, selecciona coche, tramo, sentido, luz y asfalto. Pulsa **Multijugador · IA**, escribe tu nombre y crea la sala. Envía el enlace solo a tu grupo. Cada invitado abre el enlace, escribe su nombre y pulsa **Entrar**. El anfitrión pulsa **Dar la salida** cuando estén todos. El límite es de diez pilotos contando al anfitrión. La sala queda cerrada a nuevas entradas durante la partida.

El anfitrión debe mantener la pestaña en primer plano hasta que terminen todos. Al cerrar la sala se pierden los resultados. Para cambiar de tramo o repetir, crea una sala nueva. En exploración libre podéis circular juntos sin meta.

## Correr solo

Elige un tramo cronometrado y pulsa **Correr contra 3 rivales de IA**. También puedes hacerlo desde una sala vacía. La simulación es local y no necesita conectarse a PeerJS. En exploración libre se puede conducir con amigos.

El punto amarillo marca tu coche, los azules a tus amigos y los naranjas a los pilotos de IA. Los marcadores cercanos se separan ligeramente para que se vean.

## Funcionamiento

- La web es estática. Servir desde localhost o HTTPS con los archivos de lib, incluida la licencia MIT de PeerJS 1.5.5. El botón abre el mismo juego con online=1 y un fragmento con los ajustes de la sala.
- PeerJS Cloud gestiona la señalización y el navegador usa STUN de Google. Solo se carga PeerJS al enviar el formulario. La partida usa canales WebRTC directos entre cada invitado y el anfitrión. No hay servidor TURN. Si la red impide una conexión directa, probad con otra red.
- Cada navegador simula su coche. El anfitrión distribuye posiciones, orientación, progreso y tiempos de llegada. Cada cliente estima el desfase del reloj con mensajes de ida y vuelta. Los tiempos dependen de la latencia hasta el anfitrión. No hay validación competitiva de la conducción.
- Los contactos usan cajas orientadas en cada navegador. La latencia puede provocar diferencias entre pilotos. No se sincronizan daños ni obstáculos. Se desactivan tráfico, SPM y poderes.
- Sin cuentas ni escritura en Supabase. Los enlaces del reto diario son independientes. El enlace de sala da acceso a cualquiera que lo tenga. Los pares pueden conocer sus direcciones IP.

## Prueba local

Desde la raíz, ejecuta `python3 -m http.server 8224 --bind 127.0.0.1` y abre http://localhost:8224/ en dos ventanas independientes. Necesitas internet para la señalización. Prueba crear, unirte, salir al tramo, adelantar, terminar y cerrar. Para probar en dispositivos distintos usa la web por HTTPS. Ejecuta `node --test tools/test-online.mjs` para comprobar enlaces y paquetes de posición.
