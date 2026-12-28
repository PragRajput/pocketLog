import { test } from "node:test";
import assert from "node:assert/strict";
import { readMessage } from "../lib/capture-body.ts";

const SMS = 'Sent Rs.10.00\nTo "TEST" STORE & CO';
const read = (body, type) => readMessage(new Request("http://x/", { method: "POST", body, headers: type ? { "content-type": type } : {} }));
const json = (data) => read(JSON.stringify(data), "application/json");

test("JSON text field", async () => assert.equal(await json({ text: SMS }), SMS));
test("JSON with another field name", async () => assert.equal(await json({ Text: SMS }), SMS));
test("JSON with an empty text field and the SMS elsewhere", async () => assert.equal(await json({ text: "", message: SMS }), SMS));
test("JSON nested or in a list", async () => assert.equal(await json({ text: [{ content: SMS }] }), SMS));
test("JSON sent without a JSON content type", async () => assert.equal(await read(JSON.stringify({ text: SMS }), "text/plain"), SMS));
test("plain text", async () => assert.equal(await read(SMS, "text/plain"), SMS));
test("broken JSON is kept as text", async () => assert.equal(await read(`{"text":"${SMS}"}`, "application/json"), `{"text":"${SMS}"}`));
test("URL-encoded form", async () => assert.equal(await read(new URLSearchParams({ text: SMS })), SMS));
test("multipart form", async () => { const f = new FormData(); f.set("text", "Sent Rs.10.00"); assert.equal(await read(f), "Sent Rs.10.00"); });
test("multipart file", async () => { const f = new FormData(); f.set("text", new Blob([SMS]), "a.txt"); assert.equal(await read(f), SMS); });
test("empty shapes", async () => { for (const b of ["", "  ", '{"text":""}', "{}", '{"text":null}']) assert.equal(await read(b, "application/json"), ""); });
test("oversized body", async () => assert.equal(await read("x".repeat(60_000), "text/plain"), ""));
