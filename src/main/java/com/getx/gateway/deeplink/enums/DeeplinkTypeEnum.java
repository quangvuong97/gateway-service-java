package com.getx.gateway.deeplink.enums;

public enum DeeplinkTypeEnum {
  CHALLENGE("challenge"),
  EXAM("exam");

  private final String value;

  DeeplinkTypeEnum(String value) {
    this.value = value;
  }

  public String getValue() {
    return value;
  }
}
