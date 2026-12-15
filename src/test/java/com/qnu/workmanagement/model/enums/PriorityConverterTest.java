package com.qnu.workmanagement.model.enums;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class PriorityConverterTest {

    private final PriorityConverter converter = new PriorityConverter();

    @Test
    void mapsLegacyCriticalDatabaseValuesToUrgent() {
        assertEquals(Priority.URGENT, converter.convertToEntityAttribute("CRITICAL"));
    }

    @Test
    void storesUrgentUsingTheCanonicalValue() {
        assertEquals("URGENT", converter.convertToDatabaseColumn(Priority.URGENT));
    }
}
