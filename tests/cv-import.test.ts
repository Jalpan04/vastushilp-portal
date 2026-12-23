import assert from "node:assert/strict";
import test from "node:test";
import { applyImportedJsonToCv, normalizeDobToIso } from "../src/lib/cv-import";
import type { CvData } from "../src/lib/cv-docx";

const BASE_CV: CvData = {
  name: "Jalpan Vyas",
  firm: "",
  profession: "Architect",
  dob: "",
  nationality: "Indian",
  yearsExperience: "",
  email: "architect@vssangath.org",
  mobile: "+91 9000000000",
  education: [{ id: "e1", period: "", details: "" }],
  employment: [{ id: "w1", period: "", details: "" }],
  memberships: [""],
  projects: [{ id: "p1", year: "", category: "", project: "" }],
  bio: "",
};

test("parses fenced AI JSON with trailing prose braces, smart quotes, trailing commas, and numeric values", () => {
  const messy = `Here is your extracted resume:
\`\`\`json
{
  “name”: “Aarav Mehta”,
  “dob”: “24 Jun 1998”,
  “yearsExperience”: 6,
  “email”: “”,
  “mobile”: 9876543210,
  “education”: [
    { “period”: 2020, “details”: “M.Arch, CEPT University” },
    { “period”: “2013-2018”, “details”: “B.Arch, Gujarat University” },
  ],
  “employment”: [
    { “period”: “2020-2022”, “details”: “Junior Architect, Studio A” },
    { “period”: “2022-present”, “details”: “Architect, Vastushilpa Sangath LLP” },
  ],
  “projects”: [
    { “year”: 2021, “category”: “Housing”, “project”: “Riverfront Homes” },
    { “year”: 2025, “category”: “Cultural”, “project”: “Civic Pavilion” },
  ],
  “bio”: “Architect focused on climate-responsive public spaces.
Works on cultural and housing projects.”,
}
\`\`\`
Note: please review {optional fields} before saving.`;

  const { data, stats } = applyImportedJsonToCv(messy, BASE_CV);
  assert.equal(data.name, "Aarav Mehta");
  assert.equal(data.email, "architect@vssangath.org"); // empty string must not overwrite existing
  assert.equal(data.dob, "1998-06-24");
  assert.equal(data.yearsExperience, "6");
  assert.equal(data.mobile, "9876543210");
  assert.equal(data.education[0].period, "2020");
  assert.equal(data.education[1].period, "2013-2018");
  assert.equal(data.employment[0].period, "2022-present");
  assert.equal(data.employment[1].period, "2020-2022");
  assert.equal(data.projects[0].year, "2025");
  assert.equal(data.projects[1].year, "2021");
  assert.equal(stats.educationCount, 2);
  assert.equal(stats.employmentCount, 2);
  assert.equal(stats.projectCount, 2);
  assert.equal(stats.hasBio, true);
});

test("normalizes common DOB formats into YYYY-MM-DD", () => {
  assert.equal(normalizeDobToIso("1995/03/09"), "1995-03-09");
  assert.equal(normalizeDobToIso("09-03-1995"), "1995-03-09");
  assert.equal(normalizeDobToIso("9 March, 1995"), "1995-03-09");
  assert.equal(normalizeDobToIso("Mar 9, 1995"), "1995-03-09");
  assert.equal(normalizeDobToIso(""), "");
});

test("throws clear error when no JSON object is pasted", () => {
  assert.throws(() => applyImportedJsonToCv("just plain text without json", BASE_CV), /No JSON object found/);
});
