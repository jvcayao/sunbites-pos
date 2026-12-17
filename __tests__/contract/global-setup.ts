import fs from "node:fs";
import path from "node:path";

/** Empties .contract-capture/ at the start of a capture run (design §4.3.1). Does nothing otherwise. */
export default function globalSetup(): void {
  if (process.env.CONTRACT_CAPTURE === "1") {
    fs.rmSync(path.join(process.cwd(), ".contract-capture"), {
      recursive: true,
      force: true,
    });
  }
}
