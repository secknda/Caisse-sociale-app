import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import * as LocalAuthentication from "expo-local-authentication";
import { PIN_HASH_KEY, BIOMETRIC_ENABLED_KEY, DEVICE_OWNER_KEY } from "./constants";

async function hashPin(pin) {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, pin);
}

export async function isPinSet() {
  const value = await SecureStore.getItemAsync(PIN_HASH_KEY);
  return !!value;
}

export async function setPin(pin) {
  const hash = await hashPin(pin);
  await SecureStore.setItemAsync(PIN_HASH_KEY, hash);
}

export async function verifyPin(pin) {
  const stored = await SecureStore.getItemAsync(PIN_HASH_KEY);
  if (!stored) return false;
  const hash = await hashPin(pin);
  return hash === stored;
}

export async function setBiometricEnabled(enabled) {
  await SecureStore.setItemAsync(BIOMETRIC_ENABLED_KEY, enabled ? "1" : "0");
}

export async function isBiometricEnabled() {
  const value = await SecureStore.getItemAsync(BIOMETRIC_ENABLED_KEY);
  return value === "1";
}

export async function isBiometricAvailable() {
  const hasHardware = await LocalAuthentication.hasHardwareAsync();
  const isEnrolled = await LocalAuthentication.isEnrolledAsync();
  return hasHardware && isEnrolled;
}

export async function promptBiometric() {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: "Déverrouiller la Caisse Sociale",
    cancelLabel: "Utiliser le code PIN",
    disableDeviceFallback: false,
  });
  return result.success;
}

export async function setDeviceOwnerName(name) {
  await SecureStore.setItemAsync(DEVICE_OWNER_KEY, name);
}

export async function getDeviceOwnerName() {
  return (await SecureStore.getItemAsync(DEVICE_OWNER_KEY)) || "";
}
