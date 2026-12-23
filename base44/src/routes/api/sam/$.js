import { createFileRoute } from "@tanstack/react-router";
import { requireUserRoute } from "@/lib/auth-middleware";
import { atiende } from "@/lib/samaritano/motor.js";
import { contexto } from "@/lib/samaritano/contexto.js";

// Todo lo que pide la aplicación (/app/). Hay que haber entrado con la cuenta
const handler = ({ request, params, context }) => atiende(contexto(context, request), request, params._splat || "");
export const Route = createFileRoute("/api/sam/$")({ server: { middleware: [requireUserRoute], handlers: { GET: handler, POST: handler } } });
