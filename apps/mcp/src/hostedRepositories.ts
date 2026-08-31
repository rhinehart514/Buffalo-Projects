// Keep the published MCP module path stable while both adapters use one
// response-validating HTTP implementation.
export {
  createHttpProjectReadRepository,
  type HttpProjectReadRepositoryOptions,
} from "@buffalo/project-client";
