package cn.chocwell.inpatient.common.config;

import cn.chocwell.inpatient.common.web.CurrentUser;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import com.baomidou.mybatisplus.annotation.DbType;
import com.baomidou.mybatisplus.core.handlers.MetaObjectHandler;
import com.baomidou.mybatisplus.extension.plugins.MybatisPlusInterceptor;
import com.baomidou.mybatisplus.extension.plugins.inner.OptimisticLockerInnerInterceptor;
import com.baomidou.mybatisplus.extension.plugins.inner.PaginationInnerInterceptor;
import org.apache.ibatis.reflection.MetaObject;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.OffsetDateTime;

@Configuration
public class MybatisPlusConfig {

    @Bean
    public MybatisPlusInterceptor mybatisPlusInterceptor() {
        MybatisPlusInterceptor interceptor = new MybatisPlusInterceptor();
        interceptor.addInnerInterceptor(new PaginationInnerInterceptor(DbType.POSTGRE_SQL));
        interceptor.addInnerInterceptor(new OptimisticLockerInnerInterceptor());
        return interceptor;
    }

    @Bean
    public MetaObjectHandler auditMetaObjectHandler() {
        return new MetaObjectHandler() {
            @Override
            public void insertFill(MetaObject mo) {
                OffsetDateTime now = OffsetDateTime.now();
                CurrentUser u = CurrentUserHolder.get();
                Long uid = u == null ? null : u.getId();
                strictInsertFill(mo, "createdAt", OffsetDateTime.class, now);
                strictInsertFill(mo, "updatedAt", OffsetDateTime.class, now);
                if (uid != null) {
                    strictInsertFill(mo, "createdBy", Long.class, uid);
                    strictInsertFill(mo, "updatedBy", Long.class, uid);
                }
            }

            @Override
            public void updateFill(MetaObject mo) {
                CurrentUser u = CurrentUserHolder.get();
                Long uid = u == null ? null : u.getId();
                strictUpdateFill(mo, "updatedAt", OffsetDateTime.class, OffsetDateTime.now());
                if (uid != null) {
                    strictUpdateFill(mo, "updatedBy", Long.class, uid);
                }
            }
        };
    }
}
