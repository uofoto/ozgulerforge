export const APP_VERSION = "1.2.0";

/** Adres sayfada ve kodda düz metin olarak durmaz; yalnızca tıklanınca birleştirilir. */
export function openMail() {
  window.location.href = ["mailto:", "iletisim", String.fromCharCode(64), "ozgulerforge", ".com.tr"].join("");
}
