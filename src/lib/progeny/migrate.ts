import versionSource from "../../../schema/version.json";

/** Versions the app can read, oldest first. Task 7 builds the migration chain here. */
export const SUPPORTED_VERSIONS: readonly (string | number)[] = [
  11,
  "progeny_1.0.0",
  "progeny_1.0.1",
  versionSource.current,
];
