import readline from "node:readline";

function infoMessage(message: string) {
  console.log("\x1b[36m%s\x1b[0m", message);
}

function errorMessage(message: string) {
  console.log("\x1b[31m%s\x1b[0m", message);
}

function successMessage(message: string) {
  console.log("\x1b[32m%s\x1b[0m", message);
}

function warningMessage(message: string) {
  console.log("\x1b[33m%s\x1b[0m", message);
}

async function inputMessage(question: string, defaultValue?: string) {
  return new Promise<string>((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    const promptedQuestion = !defaultValue
      ? `${question} `
      : `${question} (${defaultValue}) `;

    rl.question(promptedQuestion, function (answer) {
      rl.close();
      resolve(answer ? answer : defaultValue || "");
    });
  });
}

/**
 * Colored console output and a simple prompt for CLI scripts.
 *
 * @example
 *
 * import { message } from "@ludekarts/utility-belt/node";
 *
 * message.info("Building...");    // cyan
 * message.success("Done");        // green
 * message.warning("Deprecated");  // yellow
 * message.error("Failed");        // red (writes to stdout)
 *
 * // Resolves with the answer, or the default value (or "") on an empty answer.
 * const name = await message.input("Project name?", "my-app");
 */
export const message = {
  info: infoMessage,
  error: errorMessage,
  success: successMessage,
  warning: warningMessage,
  input: inputMessage,
};
