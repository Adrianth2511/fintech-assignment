"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = __importDefault(require("./app"));
const config_1 = require("./config");
app_1.default.listen(config_1.config.port, () => {
    console.log(`[Backend] Listening on port ${config_1.config.port}`);
    console.log(`[Backend] CORS origin: ${config_1.config.corsOrigin}`);
    console.log(`[Backend] Node env: ${config_1.config.nodeEnv}`);
});
