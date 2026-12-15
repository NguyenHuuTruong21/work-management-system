package com.qnu.workmanagement.dto.request;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.math.BigDecimal;
import com.qnu.workmanagement.model.enums.DelayReasonCategory;
import com.qnu.workmanagement.model.enums.DelayNature;

@Data
public class TaskExecutionUpdateRequest {
    @Size(max = 2000, message = "Nội dung cập nhật tối đa 2000 ký tự")
    private String updateNote;
    private String deliverable;
    private String delayReason;
    private DelayReasonCategory delayReasonCategory;
    private DelayNature delayNature;

    @DecimalMin(value = "0.0", message = "Thời lượng thực tế không được âm")
    @Digits(integer = 5, fraction = 2, message = "Thời lượng thực tế tối đa 99999.99 giờ")
    private BigDecimal actualHours;

    @Min(value = 0, message = "Tiến độ không được nhỏ hơn 0%")
    @Max(value = 100, message = "Tiến độ không được vượt quá 100%")
    private Integer progress;
}
