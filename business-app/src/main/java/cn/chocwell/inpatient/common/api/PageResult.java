package cn.chocwell.inpatient.common.api;

import java.util.Collections;
import java.util.List;

/**
 * 分页响应包装。字段对齐前端 §1.4。
 */
public class PageResult<T> {
    private List<T> items;
    private long total;
    private long page;
    private long size;
    private long totalPages;

    public PageResult() {}

    public PageResult(List<T> items, long total, long page, long size) {
        this.items = items == null ? Collections.emptyList() : items;
        this.total = total;
        this.page = page;
        this.size = size;
        this.totalPages = size > 0 ? (total + size - 1) / size : 0;
    }

    public static <T> PageResult<T> of(List<T> items, long total, long page, long size) {
        return new PageResult<>(items, total, page, size);
    }

    public static <T> PageResult<T> empty(long page, long size) {
        return new PageResult<>(Collections.emptyList(), 0, page, size);
    }

    public List<T> getItems() { return items; }
    public void setItems(List<T> items) { this.items = items; }
    public long getTotal() { return total; }
    public void setTotal(long total) { this.total = total; }
    public long getPage() { return page; }
    public void setPage(long page) { this.page = page; }
    public long getSize() { return size; }
    public void setSize(long size) { this.size = size; }
    public long getTotalPages() { return totalPages; }
    public void setTotalPages(long totalPages) { this.totalPages = totalPages; }
}
