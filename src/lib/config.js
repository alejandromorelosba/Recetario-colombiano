// Configuración del FRONTEND (el navegador). La del backend vive en src/Services/config.js
// y nunca debe importarse desde aquí: contiene secretos y dependencias de Node.
// Parcel sustituye process.env.X por el valor definido en .env al compilar.
const rawApi = process.env.API_URL || "http://localhost:3000";

export const API_URL = rawApi.replace(/\/+$/, "");
export const CONTACT_EMAIL = process.env.CONTACT_EMAIL || "";
