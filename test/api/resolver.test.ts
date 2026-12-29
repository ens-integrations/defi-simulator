/**
 * @jest-environment node
 */
import fetchMock from "jest-fetch-mock";
import { encodeErrorResult, parseAbi } from "viem";

import { getResolvedAddress } from "../../pages/api/resolver";

const errors = parseAbi([
  "error ResolverNotFound(bytes name)",
  "error ResolverError(bytes errorData)",
]);

const mockRevert = (data: string) =>
  fetchMock.mockResponse(async (req) => {
    const { id } = await req.json();
    return JSON.stringify({
      jsonrpc: "2.0",
      id,
      error: { code: 3, message: "execution reverted", data },
    });
  });

describe("getResolvedAddress", () => {
  beforeEach(() => fetchMock.resetMocks());

  it("returns an address as is, without a request", async () => {
    const address = "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045";
    expect(await getResolvedAddress(address)).toBe(address);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(["0xD8dA6BF26964aF9D7eEd9e03E53415D37aA96046", "0x1234"])(
    "throws for the malformed address %s",
    async (address) => {
      await expect(getResolvedAddress(address)).rejects.toThrow(
        /invalid address|bad address checksum/,
      );
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("returns null for a name without a resolver", async () => {
    mockRevert(
      encodeErrorResult({
        abi: errors,
        errorName: "ResolverNotFound",
        args: ["0x"],
      }),
    );
    expect(await getResolvedAddress("unregistered.eth")).toBeNull();
  });

  it("throws when the resolver itself fails", async () => {
    mockRevert(
      encodeErrorResult({
        abi: errors,
        errorName: "ResolverError",
        args: ["0x"],
      }),
    );
    await expect(getResolvedAddress("broken.eth")).rejects.toThrow();
  });

  it("throws when the RPC fails", async () => {
    fetchMock.mockResponse("", { status: 403 });
    await expect(getResolvedAddress("vitalik.eth")).rejects.toThrow();
  });
});
