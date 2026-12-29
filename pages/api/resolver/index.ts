import type { NextApiRequest, NextApiResponse } from "next";
import { ethers } from "ethers";
import {
  BaseError,
  ContractFunctionRevertedError,
  createClient,
  http,
} from "viem";
import { mainnet } from "viem/chains";
import { getEnsAddress, normalize } from "viem/ens";

const allowedMethods = ["POST", "OPTIONS"];

/** Universal Resolver errors for a name without an address. */
const noAddressErrors = [
  "ResolverNotFound",
  "ResolverNotContract",
  "UnsupportedResolverProfile",
];

const handler = async (_req: NextApiRequest, res: NextApiResponse) => {
  try {
    if (!allowedMethods.includes(_req.method!)) {
      res.status(405).send({ message: "Method not allowed." });
      return;
    }

    const { address } = JSON.parse(_req.body);
    let resolvedAddress = address;
    if (!ethers.utils.isAddress(address)) {
      resolvedAddress =
        (await getResolvedAddress(address)) ||
        "0x87cCC67f0c1b67745989542152DD4acff3841CD6";
    }

    res.status(200).send(resolvedAddress);
  } catch (err: any) {
    res.status(500).json({ statusCode: 500, message: err.message });
  }
};

export const getResolvedAddress = async (address: string) => {
  if (ethers.utils.isAddress(address)) return address;
  // Hex that is not a valid address is a typo, not a name: getAddress throws.
  if (ethers.utils.isHexString(address))
    return ethers.utils.getAddress(address);
  const client = createClient({
    chain: mainnet,
    transport: http(
      `https://eth-mainnet.g.alchemy.com/v2/${process.env.NEXT_PUBLIC_ALCHEMY_API_KEY}`,
    ),
  });
  const name = normalize(address);
  try {
    return await getEnsAddress(client, { name, strict: true });
  } catch (err) {
    // Only treat "this name has no address" as null. Anything else, such as an
    // offchain name's gateway being down, must not fall back to the default.
    const revert =
      err instanceof BaseError &&
      err.walk((e) => e instanceof ContractFunctionRevertedError);
    if (
      revert instanceof ContractFunctionRevertedError &&
      noAddressErrors.includes(revert.data?.errorName ?? "")
    ) {
      return null;
    }
    throw err;
  }
};

export default handler;
