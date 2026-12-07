/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Adresse du backend Laravel, sans « /api/v1 ». */
  readonly VITE_API_URL: string
  readonly VITE_APP_NOM?: string
  readonly VITE_RAFRAICHISSEMENT_AGENTS?: string
  readonly VITE_PORT?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** Lecteur de QR code natif (Chrome, Edge, Android). */
interface BarcodeDetectorOptions { formats?: string[] }
interface DetectedBarcode { rawValue: string }
declare class BarcodeDetector {
  constructor(options?: BarcodeDetectorOptions)
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>
}
interface Window { BarcodeDetector?: typeof BarcodeDetector }
