import { speech } from "./src/speech/engine.js";

const text =
  `**Question 7.7 – The GQM Approach**

Good day everyone.

GQM means Goal, Question and Metric.

It is simply a method we use to measure whether we are achieving our objectives.

For CodeWave, our goal is to reduce defects found by customers by 50% within 12 months.

To achieve this, we ask three questions:

**First:** How many defects are customers finding? We measure the number of customer complaints and the percentage reduction in defects.

**Second:** How effective is our testing? We measure how many defects are discovered during testing and how many are fixed before release.

**Third:** Are developers following the correct process? We measure the number of code reviews completed and the percentage of projects following our testing procedures.

For example, if customers currently report 20 defects per month, our target is to reduce that number to 10 within 12 months.

In conclusion, GQM helps CodeWave measure its progress using real data instead of guessing.

Thank you.`;

// await speech.speak(text);

const path = await speech.save(text);
console.log("Saved:", path);