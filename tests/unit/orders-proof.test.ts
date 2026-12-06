import { describe, expect, it } from "vitest";
import { validateProofFile, MAX_PROOF_BYTES, MAX_PROOF_REQUEST_BYTES, signProofDownload, verifyProofDownload } from "@/lib/orders/proofs";

describe("proof uploads", () => {
  it("accepts only PDF, JPEG and PNG based on file magic bytes", async () => {
    expect((await validateProofFile(new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31])], "x.bin"))).mediaType).toBe("application/pdf");
    expect((await validateProofFile(new File([new Uint8Array([0xff, 0xd8, 0xff, 0x00])], "x.pdf"))).mediaType).toBe("image/jpeg");
    expect((await validateProofFile(new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], "x.txt"))).mediaType).toBe("image/png");
    await expect(validateProofFile(new File(["plain"], "x.pdf", { type: "application/pdf" }))).rejects.toThrow("unsupported_proof_type");
  });

  it("enforces the 3 MB file limit and signs short-lived admin download URLs", async () => {
    const oversized = new File([new Uint8Array(MAX_PROOF_BYTES + 1)], "big.pdf");
    await expect(validateProofFile(oversized)).rejects.toThrow("proof_too_large");
    expect(MAX_PROOF_REQUEST_BYTES).toBeLessThan(4_500_000);
    const signature = await signProofDownload("proofs/synthetic", 1_800_000_200, "test-signing-secret");
    expect(await verifyProofDownload("proofs/synthetic", 1_800_000_200, signature, "test-signing-secret", 1_800_000_000_000)).toBe(true);
    expect(await verifyProofDownload("proofs/other", 1_800_000_200, signature, "test-signing-secret", 1_800_000_000_000)).toBe(false);
    expect(await verifyProofDownload("proofs/synthetic", 1_800_000_301, signature, "test-signing-secret", 1_800_000_000_000)).toBe(false);
  });
});
