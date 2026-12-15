package com.qnu.workmanagement.model.enums;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

@Converter
public class PriorityConverter implements AttributeConverter<Priority, String> {

    @Override
    public String convertToDatabaseColumn(Priority priority) {
        return priority == null ? null : priority.name();
    }

    @Override
    public Priority convertToEntityAttribute(String value) {
        if (value == null) {
            return null;
        }
        return "CRITICAL".equals(value) ? Priority.URGENT : Priority.valueOf(value);
    }
}
