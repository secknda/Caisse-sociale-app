import * as FileSystem from "expo-file-system/legacy";

// Sur certains téléphones Android, le fichier renvoyé par expo-document-picker
// (même avec copyToCacheDirectory: true) n'est pas toujours lisible directement
// à cause d'un bug connu d'Android/Expo (erreur "isn't readable"). Le contournement
// fiable consiste à désactiver cette copie automatique et à faire la copie
// nous-mêmes vers le dossier de cache de l'application avant de lire le fichier.
export async function copyPickedFileToCache(sourceUri, fileName) {
  const dir = FileSystem.cacheDirectory + "picked/";
  const dirInfo = await FileSystem.getInfoAsync(dir);
  if (!dirInfo.exists) {
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  }
  const destUri = dir + Date.now() + "_" + (fileName || "fichier");
  await FileSystem.copyAsync({ from: sourceUri, to: destUri });
  return destUri;
}
