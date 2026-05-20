package cn.chocwell.inpatient.common.util;

import cn.chocwell.inpatient.common.api.PageResult;
import com.baomidou.mybatisplus.core.metadata.IPage;

import java.util.List;
import java.util.function.Function;
import java.util.stream.Collectors;

public final class PageHelper {
    private PageHelper() {}

    public static <E, D> PageResult<D> from(IPage<E> page, Function<E, D> mapper) {
        List<D> items = page.getRecords().stream().map(mapper).collect(Collectors.toList());
        return PageResult.of(items, page.getTotal(), page.getCurrent(), page.getSize());
    }

    public static <T> PageResult<T> from(IPage<T> page) {
        return PageResult.of(page.getRecords(), page.getTotal(), page.getCurrent(), page.getSize());
    }
}
