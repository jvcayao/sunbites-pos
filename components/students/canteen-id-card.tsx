import { QRCode } from "react-qr-code";

import { getCardAccentColors } from "@/lib/utils/card-accent-colors";

interface CanteenIdCardProps {
  /** "print" = the 53.98mm x 85.6mm physical ID card. "preview" = the fluid on-screen preview. */
  variant: "print" | "preview";
  photoSrc: string | null;
  fullName: string;
  initial: string;
  gradeLevel?: string;
  studentType: "subscription" | "non_subscription";
  studentTypeLabel: string;
  enrolledFormatted: string | null;
  /** Suffix for "Valid S.Y. {schoolYearLabel}" in the footer; omit the suffix entirely when null. */
  schoolYearLabel: string | null;
  qrValue: string;
  /** Text shown below the QR code, if different from what's encoded in it. Defaults to qrValue. */
  qrDisplayText?: string;
}

export function CanteenIdCard({
  variant,
  photoSrc,
  fullName,
  initial,
  gradeLevel,
  studentType,
  studentTypeLabel,
  enrolledFormatted,
  schoolYearLabel,
  qrValue,
  qrDisplayText,
}: CanteenIdCardProps) {
  const colors = getCardAccentColors(studentType);
  const isPrint = variant === "print";
  const displayText = qrDisplayText ?? qrValue;

  return (
    <div
      data-qr-card={isPrint || undefined}
      data-qr-preview-card={isPrint ? undefined : true}
      style={
        isPrint
          ? {
              width: "53.98mm",
              height: "85.6mm",
              display: "flex",
              flexDirection: "column",
              border: `1.5px solid ${colors.borderColor}`,
              borderRadius: "3mm",
              overflow: "hidden",
              backgroundColor: "white",
              fontFamily: "sans-serif",
              boxSizing: "border-box",
            }
          : {
              display: "flex",
              flexDirection: "column",
              width: "100%",
              height: "100%",
              borderRadius: "6px",
              border: `2px solid ${colors.borderColor}`,
              overflow: "hidden",
              backgroundColor: "white",
              fontFamily: "sans-serif",
              textAlign: "center",
            }
      }
    >
      {/* Header */}
      <div
        style={
          isPrint
            ? {
                backgroundColor: colors.headerBg,
                padding: "2mm 3mm",
                flexShrink: 0,
                textAlign: "center",
              }
            : {
                flexShrink: 0,
                backgroundColor: colors.headerBg,
                padding: "4px 6px",
              }
        }
      >
        {isPrint ? (
          <div
            style={{
              color: colors.headerText,
              fontWeight: 800,
              fontSize: "8px",
              letterSpacing: "0.3px",
            }}
          >
            🍽 SUNBITES KITCHEN
          </div>
        ) : (
          <p
            style={{
              color: colors.headerText,
              fontWeight: 800,
              fontSize: "8px",
              letterSpacing: "0.3px",
              margin: 0,
            }}
          >
            🍽 Sunbites Kitchen
          </p>
        )}
        {isPrint ? (
          <div
            style={{
              color: colors.headerSubText,
              fontSize: "7px",
              marginTop: "0.5mm",
            }}
          >
            Student Canteen ID
          </div>
        ) : (
          <p
            style={{
              color: colors.headerSubText,
              fontSize: "6.5px",
              margin: "1px 0 0",
            }}
          >
            Student Canteen ID
          </p>
        )}
      </div>

      {/* Body */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          padding: isPrint ? "3mm 3mm 2mm" : "6px",
          gap: isPrint ? "1.5mm" : "3px",
          overflow: "hidden",
        }}
      >
        {photoSrc ? (
          // eslint-disable-next-line @next/next/no-img-element -- blob: object URL; next/image does not accept blob URLs
          <img
            src={photoSrc}
            alt={fullName}
            style={
              isPrint
                ? {
                    width: "18mm",
                    height: "18mm",
                    objectFit: "cover",
                    borderRadius: "2mm",
                    border: `1px solid ${colors.accentColor}`,
                    flexShrink: 0,
                  }
                : {
                    width: "44px",
                    height: "44px",
                    objectFit: "cover",
                    borderRadius: "5px",
                    border: `2px solid ${colors.borderColor}`,
                    flexShrink: 0,
                  }
            }
          />
        ) : (
          <div
            style={
              isPrint
                ? {
                    width: "18mm",
                    height: "18mm",
                    borderRadius: "2mm",
                    border: `1px solid ${colors.accentColor}`,
                    backgroundColor: colors.avatarBg,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "8mm",
                    fontWeight: 800,
                    color: colors.accentColor,
                    flexShrink: 0,
                  }
                : {
                    width: "44px",
                    height: "44px",
                    borderRadius: "5px",
                    border: `2px solid ${colors.borderColor}`,
                    backgroundColor: colors.avatarBg,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 800,
                    fontSize: "16px",
                    color: colors.accentColor,
                    flexShrink: 0,
                  }
            }
          >
            {initial}
          </div>
        )}
        {isPrint ? (
          <p
            style={{
              fontWeight: 700,
              fontSize: "9px",
              textAlign: "center",
              margin: 0,
              color: "#111",
            }}
          >
            {fullName}
          </p>
        ) : (
          <p
            style={{
              fontWeight: 700,
              fontSize: "9px",
              margin: 0,
              lineHeight: 1.2,
            }}
          >
            {fullName}
          </p>
        )}
        {gradeLevel && (
          <p
            style={{
              color: colors.accentColor,
              fontSize: "8px",
              margin: 0,
              fontWeight: isPrint ? 600 : 700,
            }}
          >
            {gradeLevel}
          </p>
        )}
        <p style={{ color: "#555", fontSize: "7px", margin: 0 }}>
          🍽 {studentTypeLabel}
        </p>
        {enrolledFormatted && (
          <p style={{ fontSize: "6.5px", color: "#444", margin: 0 }}>
            Enrolled: {enrolledFormatted}
          </p>
        )}
        <div
          style={{
            border: "1px solid #e0e0e0",
            borderRadius: isPrint ? "2mm" : "5px",
            padding: isPrint ? "1.5mm" : "3px",
            marginTop: isPrint ? "1mm" : "2px",
          }}
        >
          {isPrint ? (
            <QRCode
              value={qrValue}
              size={85}
              style={{ width: "22mm", height: "22mm" }}
            />
          ) : (
            <QRCode
              value={qrValue}
              style={{ width: "58px", height: "58px", display: "block" }}
            />
          )}
        </div>
        {isPrint ? (
          <p
            style={{
              fontFamily: "monospace",
              fontSize: "5px",
              color: "#888",
              margin: 0,
              textAlign: "center",
            }}
          >
            {displayText}
          </p>
        ) : (
          <p
            style={{
              fontFamily: "monospace",
              fontSize: "5.5px",
              color: "#888",
              margin: 0,
            }}
          >
            {displayText}
          </p>
        )}
      </div>

      {/* Footer */}
      <div
        style={
          isPrint
            ? {
                flexShrink: 0,
                backgroundColor: colors.footerBg,
                borderTop: `1px solid ${colors.footerBorder}`,
                padding: "1.5mm 3mm",
                textAlign: "center",
              }
            : {
                flexShrink: 0,
                backgroundColor: colors.footerBg,
                borderTop: `1px solid ${colors.footerBorder}`,
                padding: "3px 4px",
              }
        }
      >
        {isPrint ? (
          <p style={{ fontSize: "5.5px", color: "#666", margin: 0 }}>
            Scan QR to view wallet balance
            {schoolYearLabel ? ` • Valid S.Y. ${schoolYearLabel}` : ""}
          </p>
        ) : (
          <p
            style={{
              fontSize: "5px",
              color: "#666",
              margin: 0,
              textAlign: "center",
            }}
          >
            Scan QR to view wallet balance
            {schoolYearLabel ? ` • Valid S.Y. ${schoolYearLabel}` : ""}
          </p>
        )}
      </div>
    </div>
  );
}
