package com.getx.gateway.deeplink.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.getx.gateway.deeplink.enums.DeeplinkTypeEnum;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
@JsonInclude(JsonInclude.Include.NON_NULL)
@Schema(description = "Deeplink request object")
public class DeeplinkRequest {
  @Schema(description = "Loại deeplink: challenge, exam", requiredMode = Schema.RequiredMode.REQUIRED, example = "challenge")
  @NotNull(message = "Type is required")
  private DeeplinkTypeEnum type;

  @Schema(description = "ID của resource", requiredMode = Schema.RequiredMode.REQUIRED, example = "123")
  @NotNull(message = "ID is required")
  @Positive(message = "ID must be a positive number")
  private Long id;

  @Schema(description = "Query parameters bổ sung đã URL encode (optional). Ví dụ: tab%3Ddetails%26mode%3Dpreview", example = "tab%3Ddetails%26mode%3Dpreview")
  private String queryParams;
}