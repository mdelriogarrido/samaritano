import { createFileRoute } from "@tanstack/react-router";
import { entrada } from "@/lib/samaritano/motor.js";
import { contexto } from "@/lib/samaritano/contexto.js";

// Aquí manda los pedidos otro programa. No hay cuenta: la dirección es secreta y cada empresa puede cambiarla
export const Route = createFileRoute("/api/entrada/$clave")({ server: { handlers: { POST: ({ request, params, context }) => entrada(contexto(context, request), request, params.clave) } } });
