"use client";

import { useEffect, useRef, useState } from "react";

import { Camera } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface CameraModalProps {
  open: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
}

export function CameraModal({ open, onClose, onCapture }: CameraModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
  const [captured, setCaptured] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const startStream = async () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      const videoConstraint = selectedDeviceId
        ? { deviceId: { exact: selectedDeviceId } }
        : true;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraint,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
        setError(null);
        if (!selectedDeviceId) {
          const all = await navigator.mediaDevices.enumerateDevices();
          if (!cancelled)
            setDevices(all.filter((d) => d.kind === "videoinput"));
        }
      } catch {
        if (!cancelled)
          setError(
            "Camera access denied. Allow camera permissions in your browser.",
          );
      }
    };

    startStream();

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setCaptured(null);
      setError(null);
    };
  }, [open, selectedDeviceId]);

  const handleCapture = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const v = videoRef.current;
    const c = canvasRef.current;
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")?.drawImage(v, 0, 0);
    setCaptured(c.toDataURL("image/jpeg", 0.92));
  };

  const handleConfirm = () => {
    canvasRef.current?.toBlob(
      (blob) => {
        if (!blob) return;
        onCapture(new File([blob], "photo.jpg", { type: "image/jpeg" }));
        onClose();
      },
      "image/jpeg",
      0.92,
    );
  };

  const handleClose = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCaptured(null);
    setSelectedDeviceId("");
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Take Photo</DialogTitle>
          <DialogDescription>
            Use your camera to take a student ID photo.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {devices.length > 1 && !captured && (
            <Select
              value={selectedDeviceId}
              onValueChange={(v) => v && setSelectedDeviceId(v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select camera" />
              </SelectTrigger>
              <SelectContent>
                {devices.map((d, i) => (
                  <SelectItem key={d.deviceId} value={d.deviceId}>
                    {d.label || `Camera ${i + 1}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {error ? (
            <p className="rounded-lg bg-destructive/10 p-4 text-sm text-destructive text-center">
              {error}
            </p>
          ) : (
            <div className="relative overflow-hidden rounded-xl bg-black aspect-[4/3] w-full">
              {!captured ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element -- data: URL from canvas.toDataURL(); next/image does not accept data URLs
                <img
                  src={captured}
                  alt="Captured"
                  className="h-full w-full object-cover"
                />
              )}
            </div>
          )}

          <canvas ref={canvasRef} className="hidden" />
        </div>

        <DialogFooter>
          {!captured ? (
            <>
              <Button variant="outline" onClick={handleClose}>
                Cancel
              </Button>
              <Button onClick={handleCapture} disabled={!!error}>
                <Camera className="mr-2 h-4 w-4" />
                Capture
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setCaptured(null)}>
                Retake
              </Button>
              <Button onClick={handleConfirm}>Use Photo</Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
