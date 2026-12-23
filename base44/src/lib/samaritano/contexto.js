import wasm from "./sqlite.wasm";

// Las reglas de las entidades solo dejan pasar al administrador. El servidor entra con su permiso
// y es motor.js quien comprueba de qué empresa es cada persona
export function contexto(context, request) {
  const b = context.getBase44().asServiceRole, C = b.integrations.Core;
  return {
    wasm, E: b.entities, user: context.user, esDueno: context.user?.role === "admin", como: request.headers.get("x-como"),
    llm: (x) => C.InvokeLLM(x),
    sube: async (datos, tipo) => (await C.UploadPrivateFile({ file: new File([datos], "pedido." + tipo.split("/")[1], { type: tipo }) })).file_uri,
    firma: async (uri) => (await C.CreateFileSignedUrl({ file_uri: uri, expires_in: 600 })).signed_url,
  };
}
