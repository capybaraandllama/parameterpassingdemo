// THE PROGRAM: a function, and an event handler that calls it.
// Lines starting with "await visual." only drive the animation (visualizer.js).
// Delete them and the program still works.

const massAInput = document.getElementById("mass-a");
const velocityAInput = document.getElementById("velocity-a");
const massBInput = document.getElementById("mass-b");
const velocityBInput = document.getElementById("velocity-b");
const resultOutput = document.getElementById("result");

// Momentum (kg·m/s) that sphere 1 gives sphere 2 in a head-on elastic collision.
// It knows nothing about the web page: data enters only through its parameters
// and leaves only through return.
function momentumTransfer(
    mass1, velocity1, mass2, velocity2) {
  const closingSpeed = velocity1 - velocity2;
  if (closingSpeed <= 0) {
    return 0; // they never touch
  }
  const reducedMass =
    (mass1 * mass2) / (mass1 + mass2);
  return 2 * reducedMass * closingSpeed;
}

async function handleCalculate(event) {
  event.preventDefault();
  await visual.start();

  // Get the data from the page
  const massA = Number(massAInput.value);
  const velocityA = Number(velocityAInput.value);
  const massB = Number(massBInput.value);
  const velocityB = Number(velocityBInput.value);
  await visual.readInputs([massA, velocityA, massB, velocityB]);

  // Send it to the function
  await visual.passArguments([massA, velocityA, massB, velocityB]);
  const transfer = momentumTransfer(
    massA, velocityA, massB, velocityB);
  await visual.returnValue(transfer, [massA, velocityA, massB, velocityB]);

  // Display the result
  await visual.sendToPage(transfer);
  resultOutput.textContent =
    Number(transfer.toPrecision(4)) + " kg·m/s";
  await visual.finish();
}

document.getElementById("collision-form")
  .addEventListener("submit", handleCalculate);

visual.showCode(handleCalculate, momentumTransfer);
