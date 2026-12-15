// Radiografía de un proceso. La metodología (guía de análisis y guía de respuesta) vive en la
// tabla diagnostic_settings y se administra desde Configuraciones. Este archivo solo contiene
// lo que el código necesita conocer: la forma de los datos y los límites de la conversación.
export const VERSION = '2.0.0';
export const OPENING = 'Cuéntame qué proceso de tu negocio quieres radiografiar y quién es el responsable. Elige uno solo, por ejemplo cotizar, cobrar o atender un pedido.';
export const FALLBACK_QUESTION = '¿Puedes contarme cómo ocurrió la última vez que se hizo este proceso, paso a paso?';
// Datos mínimos que la guía de análisis pide reunir. El servidor solo usa estas marcas para saber
// cuándo cerrar la conversación; el contenido del informe sale de lo que la persona dijo.
export const INFO_ITEMS = [
  { id: 'process', label: 'Proceso y responsable' },
  { id: 'trigger', label: 'Qué lo activa y qué espera lograr' },
  { id: 'steps', label: 'Pasos, personas y herramientas' },
  { id: 'volume', label: 'Frecuencia o volumen' },
  { id: 'baseline', label: 'Tiempo y costo de hoy' },
  { id: 'pain', label: 'Esperas, errores o dependencias' },
  { id: 'failure', label: 'Qué pasa cuando falla' },
];
export const REQUIRED_ITEMS = ['process', 'steps', 'pain'];
export const MIN_TURNS_TO_WRAP_UP = 3;
export const MAX_USER_TURNS = 12;
export const CAUSES = ['falta de información', 'trabajo manual repetitivo', 'dependencia de una persona', 'decisión sin criterio', 'herramientas desconectadas'];
export const SOLUTIONS = ['IA', 'automatización', 'cambio de proceso', 'herramienta a la medida'];
export const LEVELS = ['bajo', 'medio', 'alto'];
export const UNKNOWN = 'por medir';
export const isReady = known => REQUIRED_ITEMS.every(id => known?.[id] === true);
export const knownCount = known => INFO_ITEMS.filter(item => known?.[item.id] === true).length;
