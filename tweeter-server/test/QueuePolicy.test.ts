// AI-assisted: see AI-ATTRIBUTION.md
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

it("binds each TLS denial to exactly one queue ARN, as required by the live SQS policy API", () => {
  const template = JSON.parse(readFileSync(resolve(__dirname, "../template.json"), "utf8"));
  const resources = template.Resources as Record<string, { Type: string; Properties: any }>;
  const queues = Object.keys(resources).filter(name => resources[name].Type === "AWS::SQS::Queue");
  const policies = Object.values(resources).filter(resource => resource.Type === "AWS::SQS::QueuePolicy");
  expect(queues).toHaveLength(5);
  for (const queue of queues) {
    const bound = policies.filter(policy => policy.Properties.Queues.some((ref: { Ref: string }) => ref.Ref === queue));
    expect(bound).toHaveLength(1);
    expect(bound[0].Properties.Queues).toEqual([{ Ref: queue }]);
    expect(bound[0].Properties.PolicyDocument.Statement).toEqual([expect.objectContaining({
      Effect: "Deny", Principal: "*", Action: "sqs:*", Resource: { "Fn::GetAtt": [queue, "Arn"] },
      Condition: { Bool: { "aws:SecureTransport": "false" } },
    })]);
  }
});
