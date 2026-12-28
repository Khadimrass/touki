import "@testing-library/jest-dom/vitest";
import { changerLangue } from "../lib/langue";

// Les textes attendus dans ces tests sont en français ; jsdom se présente en anglais.
// `changerLangue` plutôt que la mémoire du navigateur : certains tests la vident.
changerLangue("fr");
