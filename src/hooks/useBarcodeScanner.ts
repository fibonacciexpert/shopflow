import { useEffect, useRef, useState } from "react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";

interface UsBarcodeScannerProps {
  onScan: (decodedText: string, format: string) => void;
  onError?: (error: string) => void;
}

export const useBarcodeScanner = ({ onScan, onError }: UsBarcodeScannerProps) => {
  const [isScanning, setIsScanning] = useState(false);
  const [hasCamera, setHasCamera] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const hasScannedRef = useRef(false);

  useEffect(() => {
    // Initial camera check - don't show errors yet
    Html5Qrcode.getCameras()
      .then((cameras) => {
        setHasCamera(cameras.length > 0);
      })
      .catch(() => {
        // Silently fail initial check - will retry when user clicks scan
        setHasCamera(false);
      });
  }, []);

  const startScanning = async (elementId: string) => {
    if (isScanning) return;

    // Reset scan flag
    hasScannedRef.current = false;

    // Always re-check cameras when user clicks scan
    try {
      const cameras = await Html5Qrcode.getCameras();
      if (cameras.length === 0) {
        onError?.("No camera found on this device. Use manual entry instead.");
        return;
      }
      setHasCamera(true);
    } catch (err: any) {
      console.error("Camera access error:", err);

      // Provide specific error messages based on error type
      if (err.name === "NotAllowedError") {
        onError?.("Camera permission denied. Please enable camera in your browser settings and try again.");
      } else if (err.name === "NotReadableError") {
        onError?.("Camera is busy or unavailable. Close other apps using the camera and try again.");
      } else {
        onError?.("Cannot access camera. Please use manual entry or check your device settings.");
      }
      return;
    }

    try {
      const scanner = new Html5Qrcode(elementId);
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 30,
          qrbox: (viewfinderWidth, viewfinderHeight) => {
            const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
            const qrboxSize = Math.floor(minEdge * 0.6);
            return {
              width: qrboxSize,
              height: qrboxSize,
            };
          },
          aspectRatio: 1.777778,
        },
        (decodedText, decodedResult) => {
          // Prevent multiple scans
          if (hasScannedRef.current) return;
          hasScannedRef.current = true;

          // Stop scanner immediately
          stopScanning();

          onScan(decodedText, decodedResult.result.format?.formatName || "Unknown");

          // Vibrate once
          if (navigator.vibrate) {
            navigator.vibrate(200);
          }
        },
        (errorMessage) => {
          // Ignore common scanning errors (no QR code found)
          if (!errorMessage.includes("No MultiFormat Readers were able")) {
            console.warn("Scan error:", errorMessage);
          }
        },
      );

      setIsScanning(true);
    } catch (err) {
      console.error("Failed to start scanner:", err);
      onError?.("Failed to start camera. Please check permissions.");
      setIsScanning(false);
    }
  };

  const stopScanning = async () => {
    const scanner = scannerRef.current;
    if (!scanner) return;

    try {
      // Always try stopping, even if state says otherwise
      try {
        await scanner.stop();
      } catch (err) {
        console.warn("Stop error (ignored):", err);
      }

      // Always clear the instance
      try {
        await scanner.clear();
      } catch (err) {
        console.warn("Clear error (ignored):", err);
      }

      // Also manually stop all media tracks just in case
      const video = document.querySelector("#barcode-scanner video") as HTMLVideoElement;
      if (video?.srcObject) {
        const stream = video.srcObject as MediaStream;
        stream.getTracks().forEach((track) => track.stop());
      }
    } catch (err) {
      console.error("Failed to stop scanner:", err);
    } finally {
      scannerRef.current = null;
      setIsScanning(false);
      setTorchOn(false);
    }
  };

  const toggleFlashlight = async () => {
    if (!scannerRef.current || !isScanning) {
      console.warn("Scanner not active");
      return;
    }

    try {
      const newTorchState = !torchOn;

      // Access the video element to get the MediaStream
      const videoElement = document.querySelector("#barcode-scanner video") as HTMLVideoElement;
      if (!videoElement || !videoElement.srcObject) {
        onError?.("Camera stream not available");
        return;
      }

      const stream = videoElement.srcObject as MediaStream;
      const track = stream.getVideoTracks()[0];

      // Check if torch is supported
      const capabilities = track.getCapabilities() as any;
      if (!capabilities.torch) {
        onError?.("Flashlight not supported on this device");
        return;
      }

      // Apply torch constraint
      await track.applyConstraints({
        advanced: [{ torch: newTorchState } as any],
      });

      setTorchOn(newTorchState);

      // Vibrate for feedback
      if (navigator.vibrate) {
        navigator.vibrate(50);
      }
    } catch (err) {
      console.error("Failed to toggle flashlight:", err);
      onError?.("Failed to toggle flashlight. Not supported on this device.");
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        stopScanning();
      }
    };
  }, []);

  return {
    isScanning,
    hasCamera,
    torchOn,
    startScanning,
    stopScanning,
    toggleFlashlight,
  };
};
