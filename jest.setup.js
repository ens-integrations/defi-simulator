import "@testing-library/jest-dom";
require("jest-fetch-mock").enableMocks();

// viem needs TextEncoder, which jsdom does not provide.
const { TextEncoder, TextDecoder } = require("util");
Object.assign(global, { TextEncoder, TextDecoder });
